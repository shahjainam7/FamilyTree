import { MarkerType, type Edge } from "@xyflow/react";
import { comparePersonsByAge } from "@/lib/formatters";
import type { Person, Relationship } from "@/types";
import { getGenerationTheme } from "./generation-theme";
import {
  PERSON_NODE_HEIGHT,
  PERSON_NODE_WIDTH,
  UNION_NODE_SIZE,
  type FamilyFlowNode,
} from "./tree-types";

const SPOUSE_GAP = 38;
const SIBLING_GAP = 32;
const ROOT_TREE_GAP = 76;
const GENERATION_ROW_HEIGHT = 136;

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

interface FamilyUnit {
  id: string;
  members: Person[];
  childUnits: FamilyUnit[];
  width: number;
  coupleWidth: number;
  row: number;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function isParentEdgeType(type: Relationship["type"]): boolean {
  return (
    type === "parent_child" ||
    type === "adoptive_parent" ||
    type === "step_parent"
  );
}

/**
 * Computes a clean, symmetrical, non-overlapping generational family tree layout.
 *
 * Key guarantees for complex family trees:
 * 1. Sibling branches NEVER cross or interleave with cousins from other branches.
 * 2. Every couple is centered directly above their own children.
 * 3. Spouses always sit side-by-side with a union junction badge at exact midpoint.
 * 4. Children within each family unit are strictly ordered by:
 *      (1) birthOrder (1, 2, 3...) -> (2) birthDate (oldest->youngest) -> (3) fullName.
 * 5. Supports multiple spouses, remarriage, single parents, adoptive/step edges,
 *    and disconnected branches cleanly with zero card overlaps.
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
  const validRels = relationships.filter(
    (r) => personMap.has(r.sourcePersonId) && personMap.has(r.targetPersonId)
  );

  // Build parent <-> child maps
  const childParentsMap = new Map<string, Set<string>>();
  const parentChildrenMap = new Map<string, Set<string>>();
  for (const rel of validRels) {
    if (!isParentEdgeType(rel.type)) continue;
    const pSet = childParentsMap.get(rel.targetPersonId) ?? new Set<string>();
    pSet.add(rel.sourcePersonId);
    childParentsMap.set(rel.targetPersonId, pSet);

    const cSet = parentChildrenMap.get(rel.sourcePersonId) ?? new Set<string>();
    cSet.add(rel.targetPersonId);
    parentChildrenMap.set(rel.sourcePersonId, cSet);
  }

  // Build spouse adjacency & Union records
  const spouseAdj = new Map<string, string[]>();
  const unionsMap = new Map<string, UnionRecord>();

  for (const rel of validRels) {
    if (rel.type !== "spouse" && rel.type !== "former_spouse") continue;
    const key = pairKey(rel.sourcePersonId, rel.targetPersonId);
    if (unionsMap.has(key)) continue;

    const [personA, personB] = key.split("::");
    const listA = spouseAdj.get(personA) ?? [];
    listA.push(personB);
    spouseAdj.set(personA, listA);
    const listB = spouseAdj.get(personB) ?? [];
    listB.push(personA);
    spouseAdj.set(personB, listB);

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

  // Track which parent->child links are routed via a couple union badge
  const absorbedParentChild = new Set<string>();
  for (const union of unions) {
    for (const childId of union.sharedChildIds) {
      absorbedParentChild.add(`${union.personA}->${childId}`);
      absorbedParentChild.add(`${union.personB}->${childId}`);
    }
  }

  // Compute visual generation LEVELS directly from the relationship graph so:
  //   1. Every parent is ALWAYS strictly above their children (never same row).
  //   2. Every spouse pair is ALWAYS on the exact same horizontal row.
  // Even if stored person.generation numbers were clamped to 1 or out of sync!
  const levelMap = new Map<string, number>();
  for (const p of persons) {
    levelMap.set(p.id, 0);
  }

  const maxIterations = persons.length + 6;
  for (let iter = 0; iter < maxIterations; iter++) {
    let changed = false;

    // Parent must be strictly above child
    for (const rel of validRels) {
      if (!isParentEdgeType(rel.type)) continue;
      const pLevel = levelMap.get(rel.sourcePersonId) ?? 0;
      const cLevel = levelMap.get(rel.targetPersonId) ?? 0;
      if (cLevel <= pLevel) {
        levelMap.set(rel.targetPersonId, pLevel + 1);
        changed = true;
      }
    }

    // Spouses must share the exact same level
    for (const union of unions) {
      const aLevel = levelMap.get(union.personA) ?? 0;
      const bLevel = levelMap.get(union.personB) ?? 0;
      if (aLevel !== bLevel) {
        const shared = Math.max(aLevel, bLevel);
        levelMap.set(union.personA, shared);
        levelMap.set(union.personB, shared);
        changed = true;
      }
    }

    if (!changed) break;
  }

  // Normalize levels to contiguous row indices (0, 1, 2, ...)
  const usedLevels = Array.from(new Set(levelMap.values())).sort((a, b) => a - b);
  const levelToRow = new Map(usedLevels.map((lvl, idx) => [lvl, idx]));
  const getRow = (personId: string): number =>
    levelToRow.get(levelMap.get(personId) ?? 0) ?? 0;

  // Keep a person + their spouse(s) together as a single couple cluster
  function getCoupleCluster(seedId: string, used: Set<string>): Person[] {
    const cluster: Person[] = [];
    const queue = [seedId];
    used.add(seedId);

    while (queue.length > 0) {
      const id = queue.shift()!;
      const p = personMap.get(id);
      if (p) cluster.push(p);

      // Put the seed person's spouses next to them (handles multiple spouses)
      const partners = spouseAdj.get(id) ?? [];
      for (const partnerId of partners) {
        if (!used.has(partnerId) && personMap.has(partnerId)) {
          used.add(partnerId);
          queue.push(partnerId);
        }
      }
    }

    // Keep the person with actual bloodline parents in this tree first if married in,
    // otherwise order partners oldest -> youngest.
    cluster.sort((a, b) => {
      const aHasParents = (childParentsMap.get(a.id)?.size ?? 0) > 0;
      const bHasParents = (childParentsMap.get(b.id)?.size ?? 0) > 0;
      if (aHasParents !== bHasParents) return aHasParents ? -1 : 1;
      return comparePersonsByAge(a, b);
    });
    return cluster;
  }

  // Find root people (no parents in this tree, ordered oldest generation first)
  const visitedInTree = new Set<string>();
  const rootCandidates = [...persons]
    .filter((p) => (childParentsMap.get(p.id)?.size ?? 0) === 0)
    .sort((a, b) => {
      const ra = getRow(a.id);
      const rb = getRow(b.id);
      if (ra !== rb) return ra - rb;
      return comparePersonsByAge(a, b);
    });

  // Prefer roots that actually have children/spouses first so main lineage leads
  rootCandidates.sort((a, b) => {
    const aDegree =
      (parentChildrenMap.get(a.id)?.size ?? 0) +
      (spouseAdj.get(a.id)?.length ?? 0);
    const bDegree =
      (parentChildrenMap.get(b.id)?.size ?? 0) +
      (spouseAdj.get(b.id)?.length ?? 0);
    const ra = getRow(a.id);
    const rb = getRow(b.id);
    if (ra !== rb) return ra - rb;
    if ((aDegree > 0) !== (bDegree > 0)) return aDegree > 0 ? -1 : 1;
    return comparePersonsByAge(a, b);
  });

  // Avoid claiming a spouse who married into a rooted family as a separate top root
  const hasRootedSpouse = (personId: string): boolean => {
    const stack = [personId];
    const seen = new Set<string>([personId]);
    while (stack.length > 0) {
      const cur = stack.pop()!;
      for (const partnerId of spouseAdj.get(cur) ?? []) {
        if (seen.has(partnerId)) continue;
        seen.add(partnerId);
        if ((childParentsMap.get(partnerId)?.size ?? 0) > 0) return true;
        stack.push(partnerId);
      }
    }
    return false;
  };

  function buildUnit(seedId: string): FamilyUnit | null {
    if (visitedInTree.has(seedId)) return null;
    const members = getCoupleCluster(seedId, visitedInTree);
    if (members.length === 0) return null;

    // Collect every unique child belonging to ANY member of this couple unit
    const childIdSet = new Set<string>();
    for (const member of members) {
      for (const cid of parentChildrenMap.get(member.id) ?? []) {
        if (!visitedInTree.has(cid)) {
          childIdSet.add(cid);
        }
      }
    }

    // Order children strictly by birthOrder -> birthDate -> fullName
    const orderedChildren = Array.from(childIdSet)
      .map((id) => personMap.get(id))
      .filter((p): p is Person => Boolean(p))
      .sort(comparePersonsByAge);

    const childUnits: FamilyUnit[] = [];
    for (const child of orderedChildren) {
      const unit = buildUnit(child.id);
      if (unit) childUnits.push(unit);
    }

    const coupleWidth =
      members.length * PERSON_NODE_WIDTH +
      Math.max(0, members.length - 1) * SPOUSE_GAP;
    const childrenTotalWidth =
      childUnits.reduce((sum, u) => sum + u.width, 0) +
      Math.max(0, childUnits.length - 1) * SIBLING_GAP;

    const row = Math.max(...members.map((m) => getRow(m.id)));

    return {
      id: `unit-${members.map((m) => m.id).join("-")}`,
      members,
      childUnits,
      coupleWidth,
      width: Math.max(coupleWidth, childrenTotalWidth),
      row,
    };
  }

  const rootUnits: FamilyUnit[] = [];
  for (const candidate of rootCandidates) {
    if (visitedInTree.has(candidate.id)) continue;
    if (hasRootedSpouse(candidate.id)) continue;
    const unit = buildUnit(candidate.id);
    if (unit) rootUnits.push(unit);
  }

  // Catch any remaining disconnected nodes or cycles
  for (const person of [...persons].sort((a, b) =>
    a.generation !== b.generation
      ? a.generation - b.generation
      : comparePersonsByAge(a, b)
  )) {
    if (visitedInTree.has(person.id)) continue;
    const unit = buildUnit(person.id);
    if (unit) rootUnits.push(unit);
  }

  // Recursively assign X, Y coordinates so every couple centers directly over its children
  const finalPos = new Map<string, { x: number; y: number }>();

  function placeUnit(unit: FamilyUnit, leftX: number): void {
    const unitCenterX = leftX + unit.width / 2;
    const coupleStartX = unitCenterX - unit.coupleWidth / 2;
    const y = unit.row * GENERATION_ROW_HEIGHT;

    let memberX = coupleStartX;
    for (const member of unit.members) {
      // Every member in the couple unit shares the exact same horizontal level Y
      finalPos.set(member.id, { x: memberX, y });
      memberX += PERSON_NODE_WIDTH + SPOUSE_GAP;
    }

    if (unit.childUnits.length > 0) {
      const childrenTotalWidth =
        unit.childUnits.reduce((sum, u) => sum + u.width, 0) +
        Math.max(0, unit.childUnits.length - 1) * SIBLING_GAP;
      let childCursorX = unitCenterX - childrenTotalWidth / 2;

      for (const childUnit of unit.childUnits) {
        placeUnit(childUnit, childCursorX);
        childCursorX += childUnit.width + SIBLING_GAP;
      }
    }
  }

  let rootCursorX = 0;
  for (const rootUnit of rootUnits) {
    placeUnit(rootUnit, rootCursorX);
    rootCursorX += rootUnit.width + ROOT_TREE_GAP;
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
    const computedGen = getRow(person.id) + 1;
    return {
      id: person.id,
      type: "person",
      position: pos,
      data: {
        person: { ...person, generation: computedGen },
        isSelected: callbacks.selectedPersonId === person.id,
        isSearchMatch: isMatch,
        isDimmed: hasQuery && !isMatch,
        canEdit: callbacks.canEdit,
        onSelect: callbacks.onSelect,
        onQuickAdd: callbacks.onQuickAdd,
      },
    };
  });

  // Add generation label pills aligned along the left margin of each row
  const minTreeX = Math.min(
    ...persons.map((p) => finalPos.get(p.id)?.x ?? 0)
  );
  const labelRows = Array.from(
    new Set(persons.map((p) => getRow(p.id)))
  ).sort((a, b) => a - b);

  for (const row of labelRows) {
    nodes.push({
      id: `gen-label-${row + 1}`,
      type: "genLabel",
      position: {
        x: minTreeX - 96,
        y: row * GENERATION_ROW_HEIGHT + PERSON_NODE_HEIGHT / 2 - 16,
      },
      selectable: false,
      draggable: false,
      focusable: false,
      data: {
        generation: row + 1,
      },
    });
  }

  // Build Union junction nodes & clean orthogonal edges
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
    const midY =
      (leftPos.y + rightPos.y) / 2 + PERSON_NODE_HEIGHT / 2 - UNION_NODE_SIZE / 2;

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
    const spouseStroke = isFormer ? "#B8B0A3" : "#E6C78A";

    edges.push({
      id: `edge-${union.id}-left`,
      source: left,
      sourceHandle: "right",
      target: union.id,
      targetHandle: "left",
      type: "straight",
      style: {
        stroke: spouseStroke,
        strokeWidth: 2.5,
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
        strokeWidth: 2.5,
        strokeDasharray: isFormer ? "5 4" : undefined,
      },
    });

    const parentTheme = getGenerationTheme(getRow(union.personA) + 1);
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
          color: parentTheme.edgeOnDark,
          width: 13,
          height: 13,
        },
        style: {
          stroke: parentTheme.edgeOnDark,
          strokeWidth: 2.25,
          opacity: 0.95,
        },
      });
    }
  }

  // Remaining direct parent -> child edges (single parent, adoptive, step-parent)
  for (const rel of validRels) {
    if (!isParentEdgeType(rel.type)) continue;
    const key = `${rel.sourcePersonId}->${rel.targetPersonId}`;
    if (absorbedParentChild.has(key)) continue;

    const isSpecial =
      rel.type === "adoptive_parent" || rel.type === "step_parent";
    const parentTheme = getGenerationTheme(getRow(rel.sourcePersonId) + 1);
    const edgeColor = isSpecial ? "#E2B571" : parentTheme.edgeOnDark;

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
      labelStyle: { fontSize: 10, fill: "#1F2623", fontWeight: 600 },
      labelBgStyle: { fill: "#F7F5EF", fillOpacity: 0.96 },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: edgeColor,
        width: 13,
        height: 13,
      },
      style: {
        stroke: edgeColor,
        strokeWidth: 2.25,
        strokeDasharray: isSpecial ? "5 4" : undefined,
        opacity: 0.95,
      },
    });
  }

  return { nodes, edges };
}
