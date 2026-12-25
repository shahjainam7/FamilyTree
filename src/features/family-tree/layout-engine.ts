import ELK, { type ElkNode, type ElkExtendedEdge } from "elkjs/lib/elk.bundled.js";
import { MarkerType, type Edge } from "@xyflow/react";
import { comparePersonsByAge } from "@/lib/formatters";
import type { Person, Relationship } from "@/types";
import {
  PERSON_NODE_HEIGHT,
  PERSON_NODE_WIDTH,
  UNION_NODE_SIZE,
  type FamilyFlowNode,
} from "./tree-types";

const elk = new ELK();

const SPOUSE_GAP = 56;
const SIBLING_GAP = 40;
const GENERATION_ROW_HEIGHT = 176;

export interface LayoutResult {
  nodes: FamilyFlowNode[];
  edges: Edge[];
}

interface LayoutCallbacks {
  selectedPersonId: string | null;
  searchQuery: string;
  canEdit: boolean;
  onSelect: (person: Person) => void;
  onQuickAdd: (person: Person, relation: "parent" | "spouse" | "child") => void;
}

interface UnionRecord {
  id: string;
  personA: string;
  personB: string;
  type: "spouse" | "former_spouse";
  sharedChildIds: string[];
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

/**
 * Computes an automatic generation-wise family tree layout using ELK.js.
 *
 * Design notes for complex structures:
 * - Each spouse / former_spouse link creates a dedicated Union junction node,
 *   so remarriage and multiple spouses never collapse into a single box.
 * - Children linked to both spouses drop cleanly from their Union node.
 * - Single-parent, adoptive, and step-parent edges connect directly with
 *   distinct edge styling so half-siblings and blended families stay clear.
 * - Zero hardcoded positions: all initial coordinates come from ELK's layered
 *   algorithm, followed by spouse side-by-side snapping and row collision avoidance.
 */
export async function computeFamilyTreeLayout(
  persons: Person[],
  relationships: Relationship[],
  callbacks: LayoutCallbacks
): Promise<LayoutResult> {
  if (persons.length === 0) {
    return { nodes: [], edges: [] };
  }

  const personMap = new Map(persons.map((p) => [p.id, p]));
  const validRelationships = relationships.filter(
    (r) => personMap.has(r.sourcePersonId) && personMap.has(r.targetPersonId)
  );

  // Build parent -> children maps per edge type
  const childParentsMap = new Map<string, Set<string>>();
  for (const rel of validRelationships) {
    if (
      rel.type === "parent_child" ||
      rel.type === "adoptive_parent" ||
      rel.type === "step_parent"
    ) {
      const set = childParentsMap.get(rel.targetPersonId) ?? new Set<string>();
      set.add(rel.sourcePersonId);
      childParentsMap.set(rel.targetPersonId, set);
    }
  }

  // Create Union records for spouse / former_spouse pairs
  const unionsMap = new Map<string, UnionRecord>();
  for (const rel of validRelationships) {
    if (rel.type !== "spouse" && rel.type !== "former_spouse") continue;
    const key = pairKey(rel.sourcePersonId, rel.targetPersonId);
    if (unionsMap.has(key)) continue;

    const [personA, personB] = key.split("::");
    const sharedChildIds: string[] = [];
    for (const [childId, parents] of childParentsMap.entries()) {
      if (parents.has(personA) && parents.has(personB)) {
        sharedChildIds.push(childId);
      }
    }

    unionsMap.set(key, {
      id: `union-${personA}-${personB}`,
      personA,
      personB,
      type: rel.type,
      sharedChildIds,
    });
  }

  const unions = Array.from(unionsMap.values());

  // Track which parent -> child pairs are already routed through a couple Union
  const absorbedParentChild = new Set<string>();
  for (const union of unions) {
    for (const childId of union.sharedChildIds) {
      absorbedParentChild.add(`${union.personA}->${childId}`);
      absorbedParentChild.add(`${union.personB}->${childId}`);
    }
  }

  // Build ELK graph input (persons + union junctions)
  const elkChildren: ElkNode[] = persons.map((person) => ({
    id: person.id,
    width: PERSON_NODE_WIDTH,
    height: PERSON_NODE_HEIGHT,
  }));

  for (const union of unions) {
    elkChildren.push({
      id: union.id,
      width: UNION_NODE_SIZE,
      height: UNION_NODE_SIZE,
    });
  }

  const elkEdges: ElkExtendedEdge[] = [];
  for (const union of unions) {
    elkEdges.push({
      id: `elk-u-${union.id}-a`,
      sources: [union.personA],
      targets: [union.id],
    });
    elkEdges.push({
      id: `elk-u-${union.id}-b`,
      sources: [union.personB],
      targets: [union.id],
    });
    for (const childId of union.sharedChildIds) {
      elkEdges.push({
        id: `elk-u-${union.id}-c-${childId}`,
        sources: [union.id],
        targets: [childId],
      });
    }
  }

  for (const rel of validRelationships) {
    if (
      rel.type === "parent_child" ||
      rel.type === "adoptive_parent" ||
      rel.type === "step_parent"
    ) {
      const k = `${rel.sourcePersonId}->${rel.targetPersonId}`;
      if (!absorbedParentChild.has(k)) {
        elkEdges.push({
          id: `elk-pc-${rel.id}`,
          sources: [rel.sourcePersonId],
          targets: [rel.targetPersonId],
        });
      }
    }
  }

  const elkGraph: ElkNode = {
    id: "familyroots-tree",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": "DOWN",
      "elk.spacing.nodeNode": String(SIBLING_GAP),
      "elk.layered.spacing.nodeNodeBetweenLayers": "72",
      "elk.layered.layering.strategy": "NETWORK_SIMPLEX",
      "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
    },
    children: elkChildren,
    edges: elkEdges,
  };

  const laidOut = await elk.layout(elkGraph);

  // Extract initial X coordinates from ELK output
  const rawPos = new Map<string, { x: number; y: number }>();
  for (const child of laidOut.children ?? []) {
    rawPos.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 });
  }

  // Group persons into horizontal generation bands (strictly parents above children)
  const generations = Array.from(
    new Set(persons.map((p) => p.generation))
  ).sort((a, b) => a - b);
  const genIndexMap = new Map(generations.map((g, idx) => [g, idx]));

  const rowGroups = new Map<number, Person[]>();
  for (const person of persons) {
    const row = genIndexMap.get(person.generation) ?? 0;
    const list = rowGroups.get(row) ?? [];
    list.push(person);
    rowGroups.set(row, list);
  }

  // Build spouse adjacency inside the same generation row so partners sit side-by-side
  const spouseAdj = new Map<string, string[]>();
  for (const union of unions) {
    const pA = personMap.get(union.personA);
    const pB = personMap.get(union.personB);
    if (!pA || !pB) continue;
    const listA = spouseAdj.get(pA.id) ?? [];
    listA.push(pB.id);
    spouseAdj.set(pA.id, listA);

    const listB = spouseAdj.get(pB.id) ?? [];
    listB.push(pA.id);
    spouseAdj.set(pB.id, listB);
  }

  const finalPos = new Map<string, { x: number; y: number }>();

  for (const [rowIdx, rowMembers] of rowGroups.entries()) {
    const y = rowIdx * GENERATION_ROW_HEIGHT;
    // Order members left-to-right from oldest to youngest (undated last)
    const sorted = [...rowMembers].sort((a, b) => {
      const ageDiff = comparePersonsByAge(a, b);
      if (ageDiff !== 0) return ageDiff;
      return (rawPos.get(a.id)?.x ?? 0) - (rawPos.get(b.id)?.x ?? 0);
    });
    const inRowSet = new Set(sorted.map((p) => p.id));
    const placed = new Set<string>();

    // Cluster connected spouses consecutively left-to-right (handles multiple spouses)
    const clusters: Person[][] = [];
    for (const member of sorted) {
      if (placed.has(member.id)) continue;
      const cluster: Person[] = [];
      const queue = [member.id];
      placed.add(member.id);

      while (queue.length > 0) {
        const currentId = queue.shift()!;
        const current = personMap.get(currentId);
        if (current) cluster.push(current);

        const partners = (spouseAdj.get(currentId) ?? []).filter(
          (id) => inRowSet.has(id) && !placed.has(id)
        );
        for (const partnerId of partners) {
          placed.add(partnerId);
          queue.push(partnerId);
        }
      }
      // Keep older partner on the left inside each couple cluster
      cluster.sort(comparePersonsByAge);
      clusters.push(cluster);
    }

    // Place clusters left-to-right ordered by oldest member (fallback to ELK X when undated)
    let cursorX = 0;
    const clusterRects = clusters.map((cluster) => {
      const avgElkX =
        cluster.reduce((sum, p) => sum + (rawPos.get(p.id)?.x ?? 0), 0) /
        cluster.length;
      const width =
        cluster.length * PERSON_NODE_WIDTH +
        Math.max(0, cluster.length - 1) * SPOUSE_GAP;
      const anchorPerson = cluster[0];
      return { cluster, anchorPerson, desiredStart: avgElkX, width };
    });
    clusterRects.sort((a, b) => {
      const aHasKey =
        typeof a.anchorPerson?.birthOrder === "number" ||
        Boolean(a.anchorPerson?.birthDate?.trim());
      const bHasKey =
        typeof b.anchorPerson?.birthOrder === "number" ||
        Boolean(b.anchorPerson?.birthDate?.trim());
      if (aHasKey && bHasKey) {
        const cmp = comparePersonsByAge(a.anchorPerson, b.anchorPerson);
        if (cmp !== 0) return cmp;
      } else if (aHasKey !== bHasKey) {
        return aHasKey ? -1 : 1;
      }
      return a.desiredStart - b.desiredStart;
    });

    for (let i = 0; i < clusterRects.length; i++) {
      const rect = clusterRects[i];
      const startX = i === 0 ? rect.desiredStart : Math.max(rect.desiredStart, cursorX);
      let memberX = startX;
      for (const member of rect.cluster) {
        finalPos.set(member.id, { x: memberX, y });
        memberX += PERSON_NODE_WIDTH + SPOUSE_GAP;
      }
      cursorX = startX + rect.width + SIBLING_GAP + 20;
    }
  }

  // Search highlighting state
  const normalizedQuery = callbacks.searchQuery.trim().toLowerCase();
  const hasQuery = normalizedQuery.length > 0;
  const matchedIds = new Set(
    hasQuery
      ? persons
          .filter(
            (p) =>
              p.fullName.toLowerCase().includes(normalizedQuery) ||
              (p.occupation?.toLowerCase().includes(normalizedQuery) ?? false) ||
              (p.birthplace?.toLowerCase().includes(normalizedQuery) ?? false)
          )
          .map((p) => p.id)
      : []
  );

  // Build React Flow Person nodes
  const nodes: FamilyFlowNode[] = persons.map((person) => {
    const pos = finalPos.get(person.id) ?? { x: 0, y: 0 };
    const isMatch = matchedIds.has(person.id);
    return {
      id: person.id,
      type: "person",
      position: pos,
      data: {
        person,
        isSelected: callbacks.selectedPersonId === person.id,
        isSearchMatch: isMatch,
        isDimmed: hasQuery && !isMatch,
        canEdit: callbacks.canEdit,
        onSelect: callbacks.onSelect,
        onQuickAdd: callbacks.onQuickAdd,
      },
    };
  });

  // Build Union junction nodes positioned at exact midpoint between spouse pair
  const edges: Edge[] = [];
  for (const union of unions) {
    const posA = finalPos.get(union.personA);
    const posB = finalPos.get(union.personB);
    if (!posA || !posB) continue;

    const left = posA.x <= posB.x ? union.personA : union.personB;
    const right = left === union.personA ? union.personB : union.personA;
    const leftPos = finalPos.get(left)!;
    const rightPos = finalPos.get(right)!;

    const midX =
      (leftPos.x + PERSON_NODE_WIDTH + rightPos.x) / 2 - UNION_NODE_SIZE / 2;
    const midY = (leftPos.y + rightPos.y) / 2 + PERSON_NODE_HEIGHT / 2 - UNION_NODE_SIZE / 2;

    nodes.push({
      id: union.id,
      type: "union",
      position: { x: midX, y: midY },
      selectable: false,
      draggable: false,
      data: {
        relationshipType: union.type,
        label: union.type === "former_spouse" ? "Former Spouse" : "Spouse",
      },
    });

    const isFormer = union.type === "former_spouse";
    const spouseStroke = isFormer ? "#9A8F82" : "#D6B98C";

    edges.push({
      id: `edge-${union.id}-left`,
      source: left,
      sourceHandle: "right",
      target: union.id,
      targetHandle: "left",
      type: "straight",
      style: {
        stroke: spouseStroke,
        strokeWidth: 2,
        strokeDasharray: isFormer ? "5 4" : undefined,
      },
    });

    edges.push({
      id: `edge-${union.id}-right`,
      source: union.id,
      sourceHandle: "right",
      target: right,
      targetHandle: "left",
      type: "straight",
      style: {
        stroke: spouseStroke,
        strokeWidth: 2,
        strokeDasharray: isFormer ? "5 4" : undefined,
      },
    });

    // Drop shared children cleanly from the center of the union node
    for (const childId of union.sharedChildIds) {
      edges.push({
        id: `edge-${union.id}-child-${childId}`,
        source: union.id,
        sourceHandle: "bottom",
        target: childId,
        targetHandle: "top",
        type: "smoothstep",
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: "#6C7E69",
          width: 14,
          height: 14,
        },
        style: {
          stroke: "#6C7E69",
          strokeWidth: 1.75,
        },
      });
    }
  }

  // Remaining direct parent -> child edges (single parent, adoptive, step-parent)
  for (const rel of validRelationships) {
    if (
      rel.type !== "parent_child" &&
      rel.type !== "adoptive_parent" &&
      rel.type !== "step_parent"
    ) {
      continue;
    }
    const key = `${rel.sourcePersonId}->${rel.targetPersonId}`;
    if (absorbedParentChild.has(key)) continue;

    const isSpecial =
      rel.type === "adoptive_parent" || rel.type === "step_parent";

    edges.push({
      id: `edge-direct-${rel.id}`,
      source: rel.sourcePersonId,
      sourceHandle: "bottom",
      target: rel.targetPersonId,
      targetHandle: "top",
      type: "smoothstep",
      label:
        rel.type === "adoptive_parent"
          ? "Adoptive"
          : rel.type === "step_parent"
          ? "Step"
          : undefined,
      labelStyle: { fontSize: 10, fill: "#5C6660", fontWeight: 500 },
      labelBgStyle: { fill: "#F7F5EF", fillOpacity: 0.92 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: isSpecial ? "#B08A52" : "#6C7E69",
        width: 14,
        height: 14,
      },
      style: {
        stroke: isSpecial ? "#B08A52" : "#6C7E69",
        strokeWidth: 1.75,
        strokeDasharray: isSpecial ? "5 4" : undefined,
      },
    });
  }

  return { nodes, edges };
}
