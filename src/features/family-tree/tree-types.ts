import type { Node } from "@xyflow/react";
import type { Person, RelationshipType } from "@/types";

export interface PersonNodeData extends Record<string, unknown> {
  person: Person;
  isSelected: boolean;
  isSearchMatch: boolean;
  isDimmed: boolean;
  canEdit: boolean;
  onSelect: (person: Person) => void;
  onQuickAdd: (person: Person, relation: "parent" | "spouse" | "child") => void;
}

export interface UnionNodeData extends Record<string, unknown> {
  relationshipType: Extract<RelationshipType, "spouse" | "former_spouse">;
  label?: string;
}

export type PersonFlowNode = Node<PersonNodeData, "person">;
export type UnionFlowNode = Node<UnionNodeData, "union">;
export type FamilyFlowNode = PersonFlowNode | UnionFlowNode;

export const PERSON_NODE_WIDTH = 224;
export const PERSON_NODE_HEIGHT = 96;
export const UNION_NODE_SIZE = 24;
