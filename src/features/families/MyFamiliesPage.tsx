import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, FolderTree, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { useDeleteFamily, useFamilies } from "@/hooks/useFamilies";
import { useAppShell } from "@/layouts/AppShellContext";
import type { FamilyRole, FamilyTree } from "@/types";
import { cn } from "@/lib/utils";
import { FamilyCard } from "./components/FamilyCard";
import { FamilyFormDialog } from "./components/FamilyFormDialog";
import { DeleteFamilyDialog } from "./components/DeleteFamilyDialog";

type RoleFilter = "all" | FamilyRole;

const ROLE_FILTERS: Array<{ value: RoleFilter; label: string }> = [
  { value: "all", label: "All Roles" },
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
];

export function MyFamiliesPage() {
  const { openCreateFamily } = useAppShell();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";

  const { data: families = [], isLoading, isError, error, refetch } = useFamilies();
  const deleteFamily = useDeleteFamily();

  const [searchQuery, setSearchQuery] = React.useState(initialQuery);
  const [roleFilter, setRoleFilter] = React.useState<RoleFilter>("all");
  const [editingFamily, setEditingFamily] = React.useState<FamilyTree | null>(
    null
  );
  const [deletingFamily, setDeletingFamily] = React.useState<FamilyTree | null>(
    null
  );

  React.useEffect(() => {
    const paramQ = searchParams.get("q");
    if (paramQ !== null && paramQ !== searchQuery) {
      setSearchQuery(paramQ);
    }
    // Sync only when URL query param changes externally (e.g. from TopNavbar search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value.trim()) {
      setSearchParams({ q: value }, { replace: true });
    } else {
      searchParams.delete("q");
      setSearchParams(searchParams, { replace: true });
    }
  };

  const filteredFamilies = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return families.filter((family) => {
      const matchesRole = roleFilter === "all" || family.role === roleFilter;
      if (!matchesRole) return false;
      if (!q) return true;
      return (
        family.name.toLowerCase().includes(q) ||
        family.description.toLowerCase().includes(q) ||
        (family.originLocation?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [families, searchQuery, roleFilter]);

  const handleConfirmDelete = () => {
    if (!deletingFamily) return;
    deleteFamily.mutate(deletingFamily.id, {
      onSuccess: () => setDeletingFamily(null),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Manage your family workspaces, view your permissions, or open a tree
            to explore its history.
          </p>
        </div>
        <Button onClick={openCreateFamily} className="shrink-0">
          <Plus className="h-4 w-4" />
          Create Family Tree
        </Button>
      </div>

      {/* Search & Filter toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(35,61,53,0.03)] lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by family name, story, or origin..."
            aria-label="Search family trees"
            className="pl-9 pr-9 bg-ivory/60"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by role"
        >
          {ROLE_FILTERS.map((filter) => {
            const active = roleFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={active}
                onClick={() => setRoleFilter(filter.value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-forest text-ivory"
                    : "bg-ivory text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results count */}
      {!isLoading && !isError && families.length > 0 && (
        <p className="text-xs font-medium text-muted-foreground">
          Showing {filteredFamilies.length} of {families.length}{" "}
          {families.length === 1 ? "family tree" : "family trees"}
        </p>
      )}

      {/* Grid states */}
      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-80 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<AlertCircle className="h-6 w-6 text-destructive" />}
          title="Could not load family trees"
          description={
            error instanceof Error
              ? error.message
              : "Please check your connection and try again."
          }
          action={
            <Button variant="outline" onClick={() => refetch()}>
              Try Again
            </Button>
          }
        />
      ) : families.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-6 w-6" />}
          title="Start your first family tree"
          description="Create a dedicated workspace to record relatives, relationships, photos, and important family events."
          action={
            <Button onClick={openCreateFamily}>
              <Plus className="h-4 w-4" />
              Create Family Tree
            </Button>
          }
        />
      ) : filteredFamilies.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title="No matching family trees"
          description="No family workspaces match your current search or role filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                handleSearchChange("");
                setRoleFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredFamilies.map((family) => (
            <FamilyCard
              key={family.id}
              family={family}
              onEdit={setEditingFamily}
              onDelete={setDeletingFamily}
            />
          ))}
        </div>
      )}

      <FamilyFormDialog
        open={Boolean(editingFamily)}
        onOpenChange={(open) => {
          if (!open) setEditingFamily(null);
        }}
        family={editingFamily}
      />

      <DeleteFamilyDialog
        family={deletingFamily}
        open={Boolean(deletingFamily)}
        onOpenChange={(open) => {
          if (!open) setDeletingFamily(null);
        }}
        onConfirm={handleConfirmDelete}
        isDeleting={deleteFamily.isPending}
      />
    </div>
  );
}
