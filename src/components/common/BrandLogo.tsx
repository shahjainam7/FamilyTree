import { cn } from "@/lib/utils";

interface BrandLogoProps {
  collapsed?: boolean;
  className?: string;
}

/**
 * Clean geometric SVG mark for FamilyRoots — a minimal botanical tree
 * formed inside a rounded forest-green emblem.
 */
export function BrandLogo({ collapsed = false, className }: BrandLogoProps) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-forest text-ivory shadow-xs ring-1 ring-gold/30">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 20V10"
            stroke="#D6B98C"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M12 13L7 9.5"
            stroke="#D6B98C"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <path
            d="M12 11.5L17 8.5"
            stroke="#D6B98C"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="12" cy="5.5" r="2.5" fill="#F7F5EF" />
          <circle cx="6.2" cy="8.5" r="2" fill="#8C9B87" />
          <circle cx="17.8" cy="7.5" r="2" fill="#8C9B87" />
          <path
            d="M8.5 20H15.5"
            stroke="#D6B98C"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span className="font-serif text-lg font-semibold tracking-tight text-foreground">
            FamilyRoots
          </span>
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
            Heritage Archive
          </span>
        </div>
      )}
    </div>
  );
}
