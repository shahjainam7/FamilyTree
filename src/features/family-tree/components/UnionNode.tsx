import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UnionFlowNode } from "../tree-types";

function UnionNodeComponent({ data }: NodeProps<UnionFlowNode>) {
  const isFormer = data.relationshipType === "former_spouse";

  return (
    <div
      title={data.label ?? "Spouse connection"}
      className={cn(
        "flex h-6 w-6 items-center justify-center rounded-full border shadow-xs",
        isFormer
          ? "border-dashed border-muted-foreground/60 bg-ivory text-muted-foreground"
          : "border-gold bg-gold-soft text-[#7A5B2A]"
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="!h-1 !w-1 !border-0 !bg-transparent"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!h-1 !w-1 !border-0 !bg-transparent"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!h-1 !w-1 !border-0 !bg-transparent"
      />
      <Heart
        className={cn("h-3 w-3", !isFormer && "fill-gold/60")}
        aria-hidden="true"
      />
    </div>
  );
}

export const UnionNode = memo(UnionNodeComponent);
