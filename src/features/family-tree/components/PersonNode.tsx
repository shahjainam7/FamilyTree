import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatLifespan, getInitials } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { PersonFlowNode } from "../tree-types";

function PersonNodeComponent({ data }: NodeProps<PersonFlowNode>) {
  const { person, isSelected, isSearchMatch, isDimmed, onSelect } = data;
  const isDeceased = Boolean(person.deathDate);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(person)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(person);
        }
      }}
      aria-label={`View ${person.fullName}, Generation ${person.generation}`}
      className={cn(
        "group relative flex h-[96px] w-[224px] cursor-pointer items-center gap-3 rounded-xl border bg-card px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "shadow-[0_2px_10px_-4px_rgba(35,61,53,0.14)] hover:-translate-y-0.5 hover:border-sage hover:shadow-[0_8px_20px_-8px_rgba(35,61,53,0.22)]",
        isSelected && "border-forest ring-2 ring-forest/25 bg-cream",
        isSearchMatch &&
          !isSelected &&
          "border-gold ring-2 ring-gold/45 bg-gold-soft/35",
        isDimmed && "opacity-35"
      )}
    >
      {/* Top & bottom handles for parent/child hierarchy */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="!h-2 !w-2 !border-0 !bg-sage/70 opacity-0 group-hover:opacity-100"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!h-2 !w-2 !border-0 !bg-sage/70 opacity-0 group-hover:opacity-100"
      />

      {/* Side handles for spouse unions */}
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="!h-2 !w-2 !border-0 !bg-gold opacity-0"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!h-2 !w-2 !border-0 !bg-gold opacity-0"
      />

      {/* Subtle top status strip */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-3 right-3 top-0 h-[3px] rounded-b-full",
          isDeceased ? "bg-sage/70" : "bg-forest"
        )}
      />

      <Avatar
        className={cn(
          "h-12 w-12 shrink-0 border-2",
          isSelected
            ? "border-forest"
            : isDeceased
            ? "border-sage/50"
            : "border-gold/55"
        )}
      >
        {person.photoUrl && (
          <AvatarImage src={person.photoUrl} alt={person.fullName} />
        )}
        <AvatarFallback
          className={cn(
            "text-xs font-semibold",
            isDeceased ? "bg-muted text-foreground" : "bg-sage-soft text-forest"
          )}
        >
          {getInitials(person.fullName)}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1">
        <p className="truncate font-serif text-[14px] font-semibold leading-tight text-foreground">
          {person.fullName}
        </p>
        <p className="mt-1 truncate text-[11px] text-muted-foreground">
          {formatLifespan(person.birthDate, person.deathDate)}
        </p>
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="inline-flex items-center rounded-full bg-sage-soft/90 px-2 py-0.5 text-[10px] font-semibold text-forest">
            Gen {person.generation}
          </span>
          {typeof person.birthOrder === "number" && (
            <span className="inline-flex items-center rounded-full bg-gold-soft px-1.5 py-0.5 text-[10px] font-semibold text-[#5f4722]">
              #{person.birthOrder}
            </span>
          )}
          {isDeceased && (
            <span className="inline-flex items-center rounded-full border border-border bg-ivory px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">
              Memorial
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export const PersonNode = memo(PersonNodeComponent);
