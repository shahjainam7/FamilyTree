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

export interface GenerationLabelNodeData extends Record<string, unknown> {
  generation: number;
}

export type PersonFlowNode = Node<PersonNodeData, "person">;
export type UnionFlowNode = Node<UnionNodeData, "union">;
export type GenerationLabelFlowNode = Node<GenerationLabelNodeData, "genLabel">;
export type FamilyFlowNode =
  | PersonFlowNode
  | UnionFlowNode
  | GenerationLabelFlowNode;

export const PERSON_NODE_WIDTH = 184;
export const PERSON_NODE_HEIGHT = 72;
export const UNION_NODE_SIZE = 20;
