import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDownUp,
  Award,
  Baby,
  Calendar,
  Clock3,
  Flame,
  FolderTree,
  GraduationCap,
  Heart,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { useFamilies } from "@/hooks/useFamilies";
import {
  useDeleteFamilyEvent,
  useFamilyEvents,
  useFamilyPersons,
} from "@/hooks/usePersons";
import { useAppShell } from "@/layouts/AppShellContext";
import { formatCalendarDate } from "@/lib/formatters";
import type { EventType, FamilyEvent } from "@/types";
import {
  EVENT_TYPE_META,
  EventFormDialog,
} from "./components/EventFormDialog";

const EVENT_ICONS: Record<EventType, React.ReactNode> = {
  birth: <Baby className="h-3.5 w-3.5" />,
  marriage: <Heart className="h-3.5 w-3.5" />,
  graduation: <GraduationCap className="h-3.5 w-3.5" />,
  anniversary: <Sparkles className="h-3.5 w-3.5" />,
  achievement: <Award className="h-3.5 w-3.5" />,
  reunion: <Users className="h-3.5 w-3.5" />,
  memorial: <Flame className="h-3.5 w-3.5" />,
  custom: <Calendar className="h-3.5 w-3.5" />,
};

export function TimelinePage() {
  const { familyId: routeFamilyId } = useParams<{ familyId?: string }>();
  const navigate = useNavigate();
  const { openCreateFamily } = useAppShell();

  const { data: families = [], isLoading: familiesLoading } = useFamilies();

  const activeFamilyId = React.useMemo(() => {
    if (routeFamilyId && families.some((f) => f.id === routeFamilyId)) {
      return routeFamilyId;
    }
    return families[0]?.id ?? "";
  }, [routeFamilyId, families]);

  const activeFamily = React.useMemo(
    () => families.find((f) => f.id === activeFamilyId) ?? null,
    [families, activeFamilyId]
  );

  const canEdit =
    !activeFamily ||
    activeFamily.role === "owner" ||
    activeFamily.role === "admin" ||
    activeFamily.role === "editor";

  const { data: events = [], isLoading: eventsLoading } = useFamilyEvents(
    activeFamilyId || undefined
  );
  const { data: members = [] } = useFamilyPersons(activeFamilyId || undefined);
  const deleteEvent = useDeleteFamilyEvent(activeFamilyId);

  const [typeFilter, setTypeFilter] = React.useState<"all" | EventType>("all");
  const [memberFilter, setMemberFilter] = React.useState<string>("all");
  const [sortOrder, setSortOrder] = React.useState<"desc" | "asc">("desc");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingEvent, setEditingEvent] = React.useState<FamilyEvent | null>(
    null
  );
  const [deletingEvent, setDeletingEvent] = React.useState<FamilyEvent | null>(
    null
  );

  const memberMap = React.useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  React.useEffect(() => {
    setTypeFilter("all");
    setMemberFilter("all");
  }, [activeFamilyId]);

  const filteredEvents = React.useMemo(() => {
    return events
      .filter((ev) => {
        if (typeFilter !== "all" && ev.type !== typeFilter) return false;
        if (
          memberFilter !== "all" &&
          !ev.relatedPersonIds.includes(memberFilter)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        return sortOrder === "asc" ? diff : -diff;
      });
  }, [events, typeFilter, memberFilter, sortOrder]);

  const handleConfirmDelete = () => {
    if (!deletingEvent) return;
    deleteEvent.mutate(deletingEvent.id, {
      onSuccess: () => setDeletingEvent(null),
    });
  };

  if (familiesLoading) {
    return <Skeleton className="h-96 w-full rounded-2xl" />;
  }

  if (families.length === 0) {
    return (
      <EmptyState
        icon={<FolderTree className="h-6 w-6" />}
        title="No family trees yet"
        description="Create your first family tree to begin recording chronological milestones and memories."
        action={
          <Button onClick={openCreateFamily}>
            <Plus className="h-4 w-4" />
            Create Family Tree
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Explore births, marriages, reunions, and milestones in chronological
          order across generations.
        </p>
        {canEdit && (
          <Button
            onClick={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Event
          </Button>
        )}
      </div>

      {/* Filters toolbar */}
      <div className="grid gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(35,61,53,0.03)] sm:grid-cols-2 lg:grid-cols-4">
        <Select
          aria-label="Select family tree"
          value={activeFamilyId}
          onChange={(e) => navigate(`/families/${e.target.value}/timeline`)}
          className="h-9 bg-ivory/70 font-medium"
        >
          {families.map((fam) => (
            <option key={fam.id} value={fam.id}>
              {fam.name}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by event type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "all" | EventType)}
          className="h-9 bg-ivory/70"
        >
          <option value="all">All Event Types</option>
          {Object.entries(EVENT_TYPE_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by family member"
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
          className="h-9 bg-ivory/70"
        >
          <option value="all">All Family Members</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.fullName}
            </option>
          ))}
        </Select>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 justify-center"
          onClick={() =>
            setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
          }
        >
          <ArrowDownUp className="h-3.5 w-3.5" />
          {sortOrder === "desc" ? "Newest First" : "Oldest First"}
        </Button>
      </div>

      {/* Timeline list */}
      {eventsLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<Clock3 className="h-6 w-6" />}
          title="No timeline events yet"
          description={`Start documenting the history of ${activeFamily?.name ?? "this family"} by adding its first milestone.`}
          action={
            canEdit ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" />
                Add First Event
              </Button>
            ) : undefined
          }
        />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={<Clock3 className="h-6 w-6" />}
          title="No matching events"
          description="No family events match your selected type or member filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setTypeFilter("all");
                setMemberFilter("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="relative space-y-5 pl-7 before:absolute before:bottom-3 before:left-[11px] before:top-3 before:w-[2px] before:bg-border">
          {filteredEvents.map((ev) => {
            const meta = EVENT_TYPE_META[ev.type];
            const year = new Date(ev.date + "T00:00:00").getFullYear();

            return (
              <div key={ev.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-7 top-5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ivory bg-forest text-ivory shadow-xs ring-2 ring-sage/35"
                >
                  {EVENT_ICONS[ev.type]}
                </span>

                <Card className="p-5 transition-all hover:border-sage/70 hover:shadow-[0_6px_18px_-10px_rgba(35,61,53,0.14)]">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                      <span className="text-xs font-medium text-muted-foreground">
                        {formatCalendarDate(ev.date)}
                      </span>
                      {!Number.isNaN(year) && (
                        <span className="text-xs text-muted-foreground/70">
                          · {year}
                        </span>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          aria-label={`Edit ${ev.title}`}
                          onClick={() => {
                            setEditingEvent(ev);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Delete ${ev.title}`}
                          onClick={() => setDeletingEvent(ev)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <h3 className="mt-2.5 font-serif text-xl font-semibold text-foreground">
                    {ev.title}
                  </h3>

                  {ev.description && (
                    <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">
                      {ev.description}
                    </p>
                  )}

                  {ev.relatedPersonIds.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
                      <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                        Involving:
                      </span>
                      {ev.relatedPersonIds.map((id) => {
                        const person = memberMap.get(id);
                        if (!person) return null;
                        return (
                          <Link
                            key={id}
                            to={`/families/${activeFamilyId}/persons/${id}`}
                            className="inline-flex items-center rounded-full border border-border bg-ivory px-2.5 py-0.5 text-xs font-medium text-forest transition-colors hover:border-sage hover:bg-sage-soft/70"
                          >
                            {person.fullName}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Event Dialog */}
      {activeFamilyId && (
        <EventFormDialog
          familyId={activeFamilyId}
          members={members}
          open={formOpen}
          onOpenChange={(open) => {
            setFormOpen(open);
            if (!open) setEditingEvent(null);
          }}
          event={editingEvent}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog
        open={Boolean(deletingEvent)}
        onOpenChange={(open) => {
          if (!open) setDeletingEvent(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete timeline event?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove{" "}
              <span className="font-semibold text-foreground">
                {deletingEvent?.title}
              </span>
              ? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteEvent.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteEvent.isPending}
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDelete();
              }}
            >
              {deleteEvent.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Delete Event
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
