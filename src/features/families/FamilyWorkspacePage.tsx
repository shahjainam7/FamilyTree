import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clock3,
  GitBranch,
  MailPlus,
  MapPin,
  Network,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { RoleBadge } from "@/components/common/RoleBadge";
import { useDeleteFamily, useFamily } from "@/hooks/useFamilies";
import { useDeletePerson, useFamilyPersons } from "@/hooks/usePersons";
import { formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Person } from "@/types";
import { FamilyFormDialog } from "./components/FamilyFormDialog";
import { DeleteFamilyDialog } from "./components/DeleteFamilyDialog";
import { PersonCard } from "@/features/persons/components/PersonCard";
import { PersonFormDialog } from "@/features/persons/components/PersonFormDialog";
import { DeletePersonDialog } from "@/features/persons/components/DeletePersonDialog";

export function FamilyWorkspacePage() {
  const { familyId = "" } = useParams<{ familyId: string }>();
  const navigate = useNavigate();

  const { data: family, isLoading, isError, error } = useFamily(familyId);
  const { data: members = [], isLoading: membersLoading } =
    useFamilyPersons(familyId);
  const deleteFamily = useDeleteFamily();
  const deletePerson = useDeletePerson(familyId);

  const [editFamilyOpen, setEditFamilyOpen] = React.useState(false);
  const [deleteFamilyOpen, setDeleteFamilyOpen] = React.useState(false);

  const [addPersonOpen, setAddPersonOpen] = React.useState(false);
  const [editingPerson, setEditingPerson] = React.useState<Person | null>(null);
  const [deletingPerson, setDeletingPerson] = React.useState<Person | null>(
    null
  );

  const [searchQuery, setSearchQuery] = React.useState("");
  const [generationFilter, setGenerationFilter] = React.useState<number | "all">(
    "all"
  );

  const generations = React.useMemo(() => {
    const unique = Array.from(new Set(members.map((m) => m.generation)));
    return unique.sort((a, b) => a - b);
  }, [members]);

  const filteredMembers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      const matchesGen =
        generationFilter === "all" || member.generation === generationFilter;
      if (!matchesGen) return false;
      if (!q) return true;
      return (
        member.fullName.toLowerCase().includes(q) ||
        (member.occupation?.toLowerCase().includes(q) ?? false) ||
        (member.birthplace?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [members, searchQuery, generationFilter]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !family) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6 text-destructive" />}
        title="Family workspace not found"
        description={
          error instanceof Error
            ? error.message
            : "This family tree may have been deleted or the link is invalid."
        }
        action={
          <Button asChild variant="outline">
            <Link to="/families">
              <ArrowLeft className="h-4 w-4" />
              Back to My Families
            </Link>
          </Button>
        }
      />
    );
  }

  const canEditFamily = family.role === "owner" || family.role === "admin";
  const canDeleteFamily = family.role === "owner";
  const canEditMembers =
    family.role === "owner" ||
    family.role === "admin" ||
    family.role === "editor";

  const handleConfirmDeleteFamily = () => {
    deleteFamily.mutate(family.id, {
      onSuccess: () => {
        setDeleteFamilyOpen(false);
        navigate("/families");
      },
    });
  };

  const handleConfirmDeletePerson = () => {
    if (!deletingPerson) return;
    deletePerson.mutate(deletingPerson.id, {
      onSuccess: () => setDeletingPerson(null),
    });
  };

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
        >
          <Link to="/families">
            <ArrowLeft className="h-4 w-4" />
            All Family Trees
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {canEditMembers && (
            <Button size="sm" onClick={() => setAddPersonOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Add Member
            </Button>
          )}
          {canEditFamily && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditFamilyOpen(true)}
            >
              <Pencil className="h-4 w-4" />
              Edit Tree
            </Button>
          )}
          {canDeleteFamily && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteFamilyOpen(true)}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          )}
        </div>
      </div>

      {/* Workspace summary card */}
      <Card className="overflow-hidden">
        <div className="h-2 bg-forest" />
        <CardContent className="p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-2xl">
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <RoleBadge role={family.role} />
                {family.originLocation && (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-sage" />
                    {family.originLocation}
                  </span>
                )}
              </div>
              <h2 className="font-serif text-2xl font-semibold text-foreground sm:text-3xl">
                {family.name}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                {family.description}
              </p>

              {/* Quick workspace links */}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link to={`/families/${family.id}/tree`}>
                    <Network className="h-3.5 w-3.5" />
                    Open Interactive Tree
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to={`/families/${family.id}/timeline`}>
                    <Clock3 className="h-3.5 w-3.5 text-sage" />
                    Timeline
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/invitations">
                    <MailPlus className="h-3.5 w-3.5 text-sage" />
                    Invitations
                  </Link>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 rounded-xl border border-border bg-ivory/70 px-5 py-3.5 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Members</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-serif text-xl font-semibold text-foreground">
                  <Users className="h-4 w-4 text-sage" />
                  {membersLoading ? family.memberCount : members.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Generations</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-serif text-xl font-semibold text-foreground">
                  <GitBranch className="h-4 w-4 text-sage" />
                  {generations.length > 0
                    ? Math.max(...generations)
                    : family.generationCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Created</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <Calendar className="h-3.5 w-3.5 text-sage" />
                  {formatShortDate(family.createdAt)}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Member Directory Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
              Family Members
            </h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Select any relative to view their full profile, relationships,
              photos, and life timeline.
            </p>
          </div>
        </div>

        {/* Search & generation filter bar */}
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search members by name, occupation, or birthplace..."
              aria-label="Search family members"
              className="bg-ivory/60 pl-9 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear member search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter by generation"
          >
            <button
              type="button"
              aria-pressed={generationFilter === "all"}
              onClick={() => setGenerationFilter("all")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                generationFilter === "all"
                  ? "bg-forest text-ivory"
                  : "bg-ivory text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              All Generations
            </button>
            {generations.map((gen) => {
              const active = generationFilter === gen;
              return (
                <button
                  key={gen}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGenerationFilter(gen)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-forest text-ivory"
                      : "bg-ivory text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  Gen {gen}
                </button>
              );
            })}
          </div>
        </div>

        {membersLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : members.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="No family members yet"
            description="Start building this family tree by adding its first relative, along with birth details and a portrait."
            action={
              canEditMembers ? (
                <Button onClick={() => setAddPersonOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Add First Member
                </Button>
              ) : undefined
            }
          />
        ) : filteredMembers.length === 0 ? (
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title="No matching members"
            description="No relatives match your current search or generation filter."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setGenerationFilter("all");
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMembers.map((member) => (
              <PersonCard
                key={member.id}
                person={member}
                onEdit={canEditMembers ? setEditingPerson : undefined}
                onDelete={canEditMembers ? setDeletingPerson : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {/* Dialogs */}
      <FamilyFormDialog
        open={editFamilyOpen}
        onOpenChange={setEditFamilyOpen}
        family={family}
      />

      <DeleteFamilyDialog
        family={family}
        open={deleteFamilyOpen}
        onOpenChange={setDeleteFamilyOpen}
        onConfirm={handleConfirmDeleteFamily}
        isDeleting={deleteFamily.isPending}
      />

      <PersonFormDialog
        familyId={family.id}
        open={addPersonOpen || Boolean(editingPerson)}
        onOpenChange={(open) => {
          if (!open) {
            setAddPersonOpen(false);
            setEditingPerson(null);
          }
        }}
        person={editingPerson}
        defaultGeneration={
          generations.length > 0 ? Math.max(...generations) : 1
        }
      />

      <DeletePersonDialog
        person={deletingPerson}
        open={Boolean(deletingPerson)}
        onOpenChange={(open) => {
          if (!open) setDeletingPerson(null);
        }}
        onConfirm={handleConfirmDeletePerson}
        isDeleting={deletePerson.isPending}
      />
    </div>
  );
}
