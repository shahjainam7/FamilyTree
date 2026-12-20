import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: number | string;
  helperText: string;
  icon: React.ReactNode;
  accent?: "forest" | "sage" | "gold";
}

const ACCENT_ICON_CLASSES = {
  forest: "bg-forest text-ivory",
  sage: "bg-sage-soft text-forest",
  gold: "bg-gold-soft text-[#6a4e1e]",
};

export function StatCard({
  label,
  value,
  helperText,
  icon,
  accent = "sage",
}: StatCardProps) {
  return (
    <Card className="p-5 transition-shadow hover:shadow-[0_6px_18px_-10px_rgba(35,61,53,0.12)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 font-serif text-3xl font-semibold tracking-tight text-foreground">
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{helperText}</p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            ACCENT_ICON_CLASSES[accent]
          )}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}
