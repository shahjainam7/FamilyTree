import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatLifespan, getInitials } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { getGenerationTheme, MEMORIAL_STYLE } from "../generation-theme";
import type { PersonFlowNode } from "../tree-types";

function PersonNodeComponent({ data }: NodeProps<PersonFlowNode>) {
  const { person, isSelected, isSearchMatch, isDimmed, onSelect } = data;
  const isDeceased = Boolean(
    person.isDeceased || person.deathDate || person.deathTithi
  );
  const theme = getGenerationTheme(person.generation);
  const lifespan = formatLifespan(person.birthDate, person.deathDate, isDeceased);
  const showLifespan = lifespan !== "Dates unknown";
  const tithiFallback = person.deathTithi || person.birthTithi || "";

  const tooltipParts: string[] = [person.fullName];
  if (showLifespan) tooltipParts.push(lifespan);
  if (person.birthTithi) tooltipParts.push(`Birth Tithi: ${person.birthTithi}`);
  if (person.deathTithi) tooltipParts.push(`Death Tithi: ${person.deathTithi}`);

  return (
    <div
      role="button"
      tabIndex={0}
      title={tooltipParts.join(" · ")}
      onClick={() => onSelect(person)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(person);
        }
      }}
      aria-label={`View ${person.fullName}, Generation ${person.generation}${isDeceased ? ", Deceased" : ""}`}
      style={{
        backgroundColor: isDeceased ? MEMORIAL_STYLE.cardBg : "#FFFFFF",
        borderColor: isSelected
          ? theme.accent
          : isSearchMatch
          ? "#C89B54"
          : isDeceased
          ? MEMORIAL_STYLE.border
          : theme.border,
        boxShadow: isSelected
          ? `0 0 0 3px ${theme.accent}44, 0 8px 20px -8px rgba(10,18,14,0.45)`
          : isSearchMatch
          ? "0 0 0 3px rgba(214,185,140,0.65), 0 6px 16px -6px rgba(10,18,14,0.35)"
          : "0 3px 10px -4px rgba(10,18,14,0.30)",
      }}
      className={cn(
        "group relative flex h-[72px] w-[184px] cursor-pointer items-center gap-2.5 overflow-hidden rounded-lg border-[1.5px] pl-3 pr-2 py-1.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isDeceased && "border-dashed",
        "hover:-translate-y-0.5 hover:brightness-[0.99]",
        isDimmed && "opacity-30 grayscale-[35%]"
      )}
    >
      {/* Top & bottom handles for parent/child hierarchy */}
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        className="!h-1.5 !w-1.5 !border-0 !bg-sage/70 opacity-0 group-hover:opacity-100"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        className="!h-1.5 !w-1.5 !border-0 !bg-sage/70 opacity-0 group-hover:opacity-100"
      />

      {/* Side handles for spouse unions */}
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        className="!h-1.5 !w-1.5 !border-0 !bg-gold opacity-0"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right"
        className="!h-1.5 !w-1.5 !border-0 !bg-gold opacity-0"
      />

      {/* Left vertical generation color bar */}
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 top-0 w-[5px]"
        style={{
          backgroundColor: isDeceased ? "#8F8575" : theme.accent,
        }}
      />

      {/* Compact corner order pill */}
      {typeof person.birthOrder === "number" && (
        <span
          aria-label={`Order ${person.birthOrder}`}
          className="absolute right-1.5 top-1 rounded px-1 py-[1px] text-[9px] font-bold leading-none bg-gold-soft text-[#5f4722]"
        >
          #{person.birthOrder}
        </span>
      )}

      <Avatar
        className="relative h-9 w-9 shrink-0 border-[1.5px]"
        style={{
          borderColor: isDeceased ? "#AEA494" : theme.accent,
        }}
      >
        {person.photoUrl && (
          <AvatarImage
            src={person.photoUrl}
            alt={person.fullName}
            className={cn(isDeceased && "grayscale-[45%]")}
          />
        )}
        <AvatarFallback
          className="text-[11px] font-bold"
          style={{
            backgroundColor: isDeceased ? MEMORIAL_STYLE.avatarBg : theme.badgeBg,
            color: isDeceased ? MEMORIAL_STYLE.avatarText : theme.badgeText,
          }}
        >
          {getInitials(person.fullName)}
        </AvatarFallback>
      </Avatar>

      <div className="relative min-w-0 flex-1 pr-3">
        <p className="truncate font-serif text-[15.5px] font-bold leading-tight tracking-tight text-charcoal">
          {person.fullName}
        </p>

        <div className="mt-1 flex items-center gap-1.5 text-[10.5px] font-medium text-[#4F5853] leading-none">
          {showLifespan ? (
            <span className="truncate">{lifespan}</span>
          ) : tithiFallback ? (
            <span className="truncate" title={tithiFallback}>
              {tithiFallback}
            </span>
          ) : (
            <span
              className="truncate"
              style={{ color: isDeceased ? MEMORIAL_STYLE.badgeText : theme.badgeText }}
            >
              {isDeceased ? "Memorial" : theme.label}
            </span>
          )}
          {showLifespan && isDeceased && (
            <span
              title="No longer living"
              className="shrink-0 rounded px-1 py-[1px] text-[8px] font-semibold uppercase tracking-wide"
              style={{
                backgroundColor: MEMORIAL_STYLE.badgeBg,
                color: MEMORIAL_STYLE.badgeText,
              }}
            >
              Late
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export const PersonNode = memo(PersonNodeComponent);
