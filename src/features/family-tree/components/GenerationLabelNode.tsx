import { memo } from "react";
import type { NodeProps } from "@xyflow/react";
import { getGenerationTheme } from "../generation-theme";
import type { GenerationLabelFlowNode } from "../tree-types";

function GenerationLabelNodeComponent({
  data,
}: NodeProps<GenerationLabelFlowNode>) {
  const theme = getGenerationTheme(data.generation);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold tracking-wide shadow-xs"
      style={{
        backgroundColor: theme.badgeBg,
        borderColor: theme.border,
        color: theme.badgeText,
      }}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: theme.accent }}
      />
      <span>{theme.label}</span>
    </div>
  );
}

export const GenerationLabelNode = memo(GenerationLabelNodeComponent);
