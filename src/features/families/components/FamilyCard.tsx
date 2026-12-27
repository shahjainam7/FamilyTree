import { Link } from "react-router-dom";
import {
  ArrowRight,
  GitBranch,
  MapPin,
  MoreVertical,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RoleBadge } from "@/components/common/RoleBadge";
import { formatRelativeDate } from "@/lib/formatters";
import type { FamilyTree } from "@/types";
import { cn } from "@/lib/utils";

const COVER_STYLES: Record<
  FamilyTree["accentTone"],
  { bg: string; pattern: string; monogramBg: string; monogramText: string }
> = {
  forest: {
    bg: "bg-[#233D35]",
    pattern: "stroke-[#D6B98C]/20",
    monogramBg: "bg-[#F7F5EF]/15 border-[#D6B98C]/40",
    monogramText: "text-[#F7F5EF]",
  },
  sage: {
    bg: "bg-[#536856]",
    pattern: "stroke-[#F7F5EF]/20",
    monogramBg: "bg-[#F7F5EF]/15 border-[#F7F5EF]/35",
    monogramText: "text-[#F7F5EF]",
  },
  gold: {
    bg: "bg-[#8F7040]",
    pattern: "stroke-[#F7F5EF]/20",
    monogramBg: "bg-[#F7F5EF]/15 border-[#F7F5EF]/35",
    monogramText: "text-[#F7F5EF]",
  },
  terracotta: {
    bg: "bg-[#7A4E3A]",
    pattern: "stroke-[#F7F5EF]/20",
    monogramBg: "bg-[#F7F5EF]/15 border-[#F7F5EF]/35",
    monogramText: "text-[#F7F5EF]",
  },
};

function getTreeMonogram(name: string): string {
  const cleaned = name.replace(/^the\s+/i, "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "FR";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

interface FamilyCardProps {
  family: FamilyTree;
  onEdit?: (family: FamilyTree) => void;
  onDelete?: (family: FamilyTree) => void;
  showActionsMenu?: boolean;
}

export function FamilyCard({
  family,
  onEdit,
  onDelete,
  showActionsMenu = true,
}: FamilyCardProps) {
  const cover = COVER_STYLES[family.accentTone] ?? COVER_STYLES.forest;
  const canEdit = family.role === "owner" || family.role === "admin";
  const canDelete = family.role === "owner";

  return (
    <Card className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-sage/70 hover:shadow-[0_8px_24px_-10px_rgba(35,61,53,0.16)]">
      {/* Subtle heritage thumbnail header */}
      <div
        className={cn(
          "relative flex h-24 items-end justify-between overflow-hidden px-5 py-4",
          cover.bg
        )}
      >
        <svg
          className={cn(
            "pointer-events-none absolute -right-4 -top-6 h-36 w-48",
            cover.pattern
          )}
          viewBox="0 0 200 140"
          fill="none"
          aria-hidden="true"
        >
          <path d="M120 135V72M120 96L82 64M120 84L158 56M82 64L62 42M82 64L98 42M158 56L142 32M158 56L180 38" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="62" cy="40" r="6" strokeWidth="1.5" />
          <circle cx="98" cy="40" r="5" strokeWidth="1.5" />
          <circle cx="142" cy="30" r="5" strokeWidth="1.5" />
          <circle cx="180" cy="36" r="6" strokeWidth="1.5" />
        </svg>

        <div
          className={cn(
            "relative flex h-11 w-11 items-center justify-center rounded-lg border font-serif text-base font-semibold tracking-wide backdrop-blur-xs",
            cover.monogramBg,
            cover.monogramText
          )}
        >
          {getTreeMonogram(family.name)}
        </div>

        <div className="relative flex items-center gap-2">
          <RoleBadge role={family.role} />

          {showActionsMenu && (onEdit || onDelete) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Actions for ${family.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-md bg-black/15 text-ivory transition-colors hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link to={`/families/${family.id}`}>
                    <ArrowRight className="text-muted-foreground" />
                    Open Workspace
                  </Link>
                </DropdownMenuItem>
                {onEdit && (
                  <DropdownMenuItem
                    disabled={!canEdit}
                    onSelect={() => onEdit(family)}
                  >
                    <Pencil className="text-muted-foreground" />
                    Edit Details
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={!canDelete}
                      onSelect={() => onDelete(family)}
                      className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                      <Trash2 />
                      Delete Tree
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-5">
        <Link
          to={`/families/${family.id}`}
          className="font-serif text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-forest focus-visible:outline-none focus-visible:underline"
        >
          {family.name}
        </Link>

        {family.originLocation && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sage" />
            <span className="truncate">{family.originLocation}</span>
          </p>
        )}

        <p className="mt-2.5 line-clamp-2 flex-1 text-sm leading-relaxed text-muted-foreground">
          {family.description}
        </p>

        {/* Metrics strip */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/80 pt-3.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground/85">
            <Users className="h-3.5 w-3.5 text-sage" />
            {family.memberCount}{" "}
            {family.memberCount === 1 ? "member" : "members"}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground/85">
            <GitBranch className="h-3.5 w-3.5 text-sage" />
            {family.generationCount}{" "}
            {family.generationCount === 1 ? "generation" : "generations"}
          </span>
          <span className="ml-auto text-[11px] text-muted-foreground">
            Updated {formatRelativeDate(family.updatedAt)}
          </span>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="mt-4 w-full justify-between border-border/90 group-hover:border-forest/35 group-hover:bg-sage-soft/40"
        >
          <Link to={`/families/${family.id}`}>
            <span>Open Workspace</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}
