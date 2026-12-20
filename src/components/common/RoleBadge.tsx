import { Badge } from "@/components/ui/badge";
import type { FamilyRole } from "@/types";

const ROLE_CONFIG: Record<
  FamilyRole,
  { label: string; variant: "default" | "gold" | "secondary" | "outline" }
> = {
  owner: { label: "Owner", variant: "default" },
  admin: { label: "Admin", variant: "gold" },
  editor: { label: "Editor", variant: "secondary" },
  viewer: { label: "Viewer", variant: "outline" },
};

export function RoleBadge({ role }: { role: FamilyRole }) {
  const config = ROLE_CONFIG[role];
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
