import * as React from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Cake,
  FolderTree,
  GitBranch,
  History,
  MailPlus,
  Plus,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { FamilyCard } from "@/features/families/components/FamilyCard";
import { FamilyFormDialog } from "@/features/families/components/FamilyFormDialog";
import { DeleteFamilyDialog } from "@/features/families/components/DeleteFamilyDialog";
import { useDashboardSummary } from "@/hooks/useDashboard";
import { useDeleteFamily } from "@/hooks/useFamilies";
import { useAppShell } from "@/layouts/AppShellContext";
import { useAuth } from "@/features/auth/AuthContext";
import {
  formatBirthdayLabel,
  formatRelativeDate,
  getInitials,
} from "@/lib/formatters";
import type { FamilyTree } from "@/types";
import { StatCard } from "./components/StatCard";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function DashboardPage() {
  const { openCreateFamily } = useAppShell();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useDashboardSummary();
  const deleteFamily = useDeleteFamily();

  const [editingFamily, setEditingFamily] = React.useState<FamilyTree | null>(
    null
  );
  const [deletingFamily, setDeletingFamily] = React.useState<FamilyTree | null>(
    null
  );

  const firstName = (user?.fullName ?? "there").split(" ")[0];

  const handleConfirmDelete = () => {
    if (!deletingFamily) return;
    deleteFamily.mutate(deletingFamily.id, {
      onSuccess: () => setDeletingFamily(null),
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <EmptyState
        icon={<AlertCircle className="h-6 w-6 text-destructive" />}
        title="Unable to load your dashboard"
        description={
          error instanceof Error
            ? error.message
            : "We ran into a problem fetching your family summary."
        }
        action={
          <Button onClick={() => refetch()} variant="outline">
            Try Again
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-7">
      {/* Warm welcome banner */}
      <section className="relative overflow-hidden rounded-2xl bg-forest px-6 py-7 text-ivory shadow-xs sm:px-8">
        <svg
          className="pointer-events-none absolute -right-10 -top-12 h-64 w-80 stroke-gold/15"
          viewBox="0 0 280 220"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M170 215V115M170 148L108 98M170 132L232 82M108 98L72 58M108 98L134 52M232 82L204 40M232 82L262 56"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="72" cy="54" r="9" strokeWidth="1.75" />
          <circle cx="134" cy="48" r="7" strokeWidth="1.75" />
          <circle cx="204" cy="36" r="8" strokeWidth="1.75" />
          <circle cx="262" cy="52" r="7" strokeWidth="1.75" />
        </svg>

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <Badge className="mb-3 bg-gold/20 text-gold hover:bg-gold/25">
              Personal Heritage Workspace
            </Badge>
            <h2 className="font-serif text-2xl font-semibold leading-tight text-ivory sm:text-3xl">
              {getGreeting()}, {firstName}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ivory/80 sm:text-base">
              You are preserving{" "}
              <span className="font-medium text-ivory">
                {data.totalMembers} relatives
              </span>{" "}
              across{" "}
              <span className="font-medium text-ivory">
                {data.totalFamilies}{" "}
                {data.totalFamilies === 1 ? "family tree" : "family trees"}
              </span>
              . Keep adding branches, stories, and milestones.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Button onClick={openCreateFamily} variant="gold" size="lg">
              <Plus className="h-4 w-4" />
              Create Family Tree
            </Button>
          </div>
        </div>
      </section>

      {/* Summary statistics */}
      <section
        aria-label="Family archive statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Family Trees"
          value={data.totalFamilies}
          helperText="Active workspaces"
          icon={<FolderTree className="h-5 w-5" />}
          accent="forest"
        />
        <StatCard
          label="Family Members"
          value={data.totalMembers}
          helperText="Across all trees"
          icon={<Users className="h-5 w-5" />}
          accent="sage"
        />
        <StatCard
          label="Deepest Lineage"
          value={`${data.totalGenerations} Gen`}
          helperText="Generations recorded"
          icon={<GitBranch className="h-5 w-5" />}
          accent="sage"
        />
        <StatCard
          label="Pending Invites"
          value={data.pendingInvitations}
          helperText="Awaiting relatives"
          icon={<MailPlus className="h-5 w-5" />}
          accent="gold"
        />
      </section>

      {/* Family Tree Overview Cards */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-foreground sm:text-2xl">
              Your Family Trees
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Jump back into a workspace or organize your branches.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm" className="text-forest">
            <Link to="/families">
              View all
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {data.families.length === 0 ? (
          <EmptyState
            icon={<FolderTree className="h-6 w-6" />}
            title="No family trees yet"
            description="Create your first family tree to start documenting ancestors, relatives, and cherished stories."
            action={
              <Button onClick={openCreateFamily}>
                <Plus className="h-4 w-4" />
                Create Family Tree
              </Button>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {data.families.slice(0, 3).map((family) => (
              <FamilyCard
                key={family.id}
                family={family}
                onEdit={setEditingFamily}
                onDelete={setDeletingFamily}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity & Upcoming Birthdays */}
      <section className="grid gap-6 lg:grid-cols-3">
        {/* Recent Activity */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-border/70">
            <div>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-sage" />
                Recent Activity
              </CardTitle>
              <CardDescription className="mt-1">
                Latest edits, invitations, and updates across your workspaces.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-border/70">
              {data.recentActivity.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-ivory/70"
                >
                  <Avatar className="mt-0.5 h-8 w-8">
                    <AvatarFallback className="text-[11px]">
                      {item.actorInitials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground leading-snug">
                      <span className="font-medium">{item.actorName}</span>{" "}
                      <span className="text-muted-foreground">
                        {item.action}
                      </span>{" "}
                      <span className="font-medium">{item.target}</span>
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                      <Link
                        to={`/families/${item.familyId}`}
                        className="font-medium text-forest hover:underline"
                      >
                        {item.familyName}
                      </Link>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDate(item.timestamp)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Upcoming Birthdays */}
        <Card>
          <CardHeader className="border-b border-border/70">
            <CardTitle className="flex items-center gap-2">
              <Cake className="h-4 w-4 text-gold" />
              Upcoming Birthdays
            </CardTitle>
            <CardDescription>
              Milestones to celebrate with relatives soon.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {data.upcomingBirthdays.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">
                No upcoming birthdays recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {data.upcomingBirthdays.map((birthday) => {
                  const info = formatBirthdayLabel(birthday.birthDate);
                  return (
                    <li key={birthday.personId}>
                      <Link
                        to={`/families/${birthday.familyId}/persons/${birthday.personId}`}
                        className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-ivory/70"
                      >
                        <Avatar className="h-9 w-9 border-gold/40">
                          <AvatarFallback className="bg-gold-soft text-[#5f4722]">
                            {getInitials(birthday.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {birthday.fullName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {info.monthDay} · Turns {info.turningAge}
                          </p>
                        </div>
                        <Badge
                          variant={info.daysUntil <= 10 ? "gold" : "outline"}
                          className="shrink-0"
                        >
                          {info.daysUntil === 0
                            ? "Today"
                            : `In ${info.daysUntil}d`}
                        </Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Edit & Delete dialogs */}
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
