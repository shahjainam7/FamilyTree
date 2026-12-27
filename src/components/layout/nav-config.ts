import {
  Clock3,
  FolderTree,
  LayoutDashboard,
  MailPlus,
  Network,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard, end: true },
  { label: "My Families", to: "/families", icon: FolderTree },
  { label: "Family Tree", to: "/tree", icon: Network },
  { label: "Timeline", to: "/timeline", icon: Clock3 },
  { label: "Invitations", to: "/invitations", icon: MailPlus },
  { label: "Settings", to: "/settings", icon: Settings },
];
