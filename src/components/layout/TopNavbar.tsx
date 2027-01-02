import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  ChevronRight,
  FolderTree,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  User as UserIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useFamilies } from "@/hooks/useFamilies";
import {
  useAcceptInvitation,
  useDeclineInvitation,
  useIncomingInvitations,
} from "@/hooks/useInvitations";
import { useAuth } from "@/features/auth/AuthContext";
import { useAppShell } from "@/layouts/AppShellContext";
import { getInitials, formatRelativeDate } from "@/lib/formatters";
import { getInitialNotifications } from "@/services/notifications.service";
import type { NotificationItem } from "@/types";
import { cn } from "@/lib/utils";

interface TopNavbarProps {
  onOpenMobileMenu: () => void;
}

interface Crumb {
  label: string;
  to?: string;
}

export function TopNavbar({ onOpenMobileMenu }: TopNavbarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { openCreateFamily, globalSearch, setGlobalSearch } = useAppShell();
  const { data: families = [] } = useFamilies();
  const { data: incomingInvites = [] } = useIncomingInvitations();
  const acceptInvite = useAcceptInvitation();
  const declineInvite = useDeclineInvitation();
  const displayName = user?.fullName ?? "Guest";
  const displayEmail = user?.email ?? "";

  const [notifications, setNotifications] = React.useState<NotificationItem[]>(
    () => getInitialNotifications()
  );
  const [searchFocused, setSearchFocused] = React.useState(false);

  const unreadCount =
    notifications.filter((n) => !n.read).length + incomingInvites.length;

  // Derive page title & breadcrumbs cleanly from the current route
  const { title, breadcrumbs } = React.useMemo<{
    title: string;
    breadcrumbs: Crumb[];
  }>(() => {
    const path = location.pathname;

    if (path === "/") {
      return {
        title: "Dashboard",
        breadcrumbs: [],
      };
    }
    if (path === "/families") {
      return {
        title: "My Families",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "My Families" },
        ],
      };
    }
    const workspaceMatch = path.match(/^\/families\/([^/]+)$/);
    if (workspaceMatch) {
      const fam = families.find((f) => f.id === workspaceMatch[1]);
      return {
        title: fam?.name ?? "Family Workspace",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "My Families", to: "/families" },
          { label: fam?.name ?? "Workspace" },
        ],
      };
    }
    const treeMatch = path.match(/^\/families\/([^/]+)\/tree$/);
    if (treeMatch) {
      const fam = families.find((f) => f.id === treeMatch[1]);
      return {
        title: "Family Tree",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "My Families", to: "/families" },
          { label: fam?.name ?? "Workspace", to: `/families/${treeMatch[1]}` },
          { label: "Tree" },
        ],
      };
    }
    const timelineMatch = path.match(/^\/families\/([^/]+)\/timeline$/);
    if (timelineMatch) {
      const fam = families.find((f) => f.id === timelineMatch[1]);
      return {
        title: "Timeline",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "My Families", to: "/families" },
          { label: fam?.name ?? "Workspace", to: `/families/${timelineMatch[1]}` },
          { label: "Timeline" },
        ],
      };
    }
    const personMatch = path.match(/^\/families\/([^/]+)\/persons\/([^/]+)$/);
    if (personMatch) {
      const fam = families.find((f) => f.id === personMatch[1]);
      return {
        title: "Member Profile",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "My Families", to: "/families" },
          { label: fam?.name ?? "Workspace", to: `/families/${personMatch[1]}` },
          { label: "Profile" },
        ],
      };
    }
    if (path === "/tree") {
      return {
        title: "Family Tree",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "Family Tree" },
        ],
      };
    }
    if (path === "/timeline") {
      return {
        title: "Timeline",
        breadcrumbs: [{ label: "Dashboard", to: "/" }, { label: "Timeline" }],
      };
    }
    if (path === "/invitations") {
      return {
        title: "Invitations",
        breadcrumbs: [
          { label: "Dashboard", to: "/" },
          { label: "Invitations" },
        ],
      };
    }
    if (path === "/settings") {
      return {
        title: "Settings",
        breadcrumbs: [{ label: "Dashboard", to: "/" }, { label: "Settings" }],
      };
    }

    return {
      title: "FamilyRoots",
      breadcrumbs: [{ label: "Dashboard", to: "/" }],
    };
  }, [location.pathname, families]);

  const searchResults = React.useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    return families
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          (f.originLocation?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 5);
  }, [families, globalSearch]);

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    toast.success("All notifications marked as read");
  };

  const handleNotificationClick = (item: NotificationItem) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    if (item.href) {
      navigate(item.href);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchResults.length > 0) {
      navigate(`/families/${searchResults[0].id}`);
      setSearchFocused(false);
    } else if (globalSearch.trim()) {
      navigate(`/families?q=${encodeURIComponent(globalSearch.trim())}`);
      setSearchFocused(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-ivory/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      {/* Left: mobile menu toggle + title + breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="min-w-0">
          {breadcrumbs.length > 0 && (
            <nav
              aria-label="Breadcrumb"
              className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex"
            >
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.label + idx}>
                  {idx > 0 && <ChevronRight className="h-3 w-3 opacity-60" />}
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="transition-colors hover:text-foreground"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="truncate font-medium text-foreground/80">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          )}
          <h1 className="truncate font-serif text-xl font-semibold leading-tight text-foreground sm:text-[1.35rem]">
            {title}
          </h1>
        </div>
      </div>

      {/* Right: search + notifications + contextual CTA + avatar menu */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Quick family search */}
        <form
          onSubmit={handleSearchSubmit}
          className="relative hidden md:block"
          role="search"
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
            placeholder="Search family trees..."
            aria-label="Search family trees"
            className="h-9 w-56 rounded-lg border border-input bg-card pl-9 pr-3 text-sm text-foreground shadow-xs transition-all placeholder:text-muted-foreground/80 focus:w-72 focus:outline-none focus:ring-2 focus:ring-ring"
          />

          {searchFocused && globalSearch.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              {searchResults.length > 0 ? (
                <ul className="py-1.5">
                  {searchResults.map((family) => (
                    <li key={family.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          navigate(`/families/${family.id}`);
                          setSearchFocused(false);
                        }}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-muted"
                      >
                        <FolderTree className="h-4 w-4 shrink-0 text-forest" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-foreground">
                            {family.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {family.memberCount} members ·{" "}
                            {family.generationCount} gen
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                  No matching family trees for &ldquo;{globalSearch}&rdquo;
                </div>
              )}
            </div>
          )}
        </form>

        {/* Notifications popover */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gold ring-2 ring-ivory" />
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-foreground">
                Notifications
              </p>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs font-medium text-forest hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-border/70">
              {incomingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-2 bg-gold-soft/45 px-4 py-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Family Tree Invitation
                    </span>
                    <span className="h-2 w-2 shrink-0 rounded-full bg-forest" />
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">{inv.invitedBy}</strong>{" "}
                    invited you to join{" "}
                    <strong className="text-foreground">{inv.familyName}</strong>{" "}
                    as <span className="capitalize font-medium">{inv.role}</span>.
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <Button
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      disabled={acceptInvite.isPending || declineInvite.isPending}
                      onClick={() =>
                        acceptInvite.mutate(inv.id, {
                          onSuccess: (accepted) =>
                            navigate(`/families/${accepted.familyId}`),
                        })
                      }
                    >
                      {acceptInvite.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 bg-card px-2.5 text-[11px]"
                      disabled={acceptInvite.isPending || declineInvite.isPending}
                      onClick={() => declineInvite.mutate(inv.id)}
                    >
                      <X className="h-3 w-3" />
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
              {notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={cn(
                    "flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors hover:bg-muted/60",
                    !item.read && "bg-sage-soft/35"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {item.title}
                    </span>
                    {!item.read && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-forest" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                  <span className="text-[11px] text-muted-foreground/80">
                    {formatRelativeDate(item.timestamp)}
                  </span>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>

        {/* Contextual primary action */}
        <Button
          onClick={openCreateFamily}
          size="sm"
          className="hidden sm:inline-flex"
        >
          <Plus className="h-4 w-4" />
          New Tree
        </Button>

        {/* User dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Open account menu"
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
            >
              <Avatar className="h-9 w-9 border-gold/50 transition-transform hover:scale-[1.03]">
                {user?.avatarUrl && (
                  <AvatarImage src={user.avatarUrl} alt={displayName} />
                )}
                <AvatarFallback className="bg-forest text-ivory">
                  {getInitials(displayName)}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
              <span className="text-sm font-semibold text-foreground">
                {displayName}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {displayEmail}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate("/settings")}>
              <UserIcon className="text-muted-foreground" />
              Profile & Account
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate("/families")}>
              <FolderTree className="text-muted-foreground" />
              My Families
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => navigate("/settings")}>
              <Settings className="text-muted-foreground" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                logout();
                toast.success("Signed out safely");
                navigate("/login", { replace: true });
              }}
            >
              <LogOut className="text-muted-foreground" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
