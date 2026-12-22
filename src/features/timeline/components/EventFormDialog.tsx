import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useCreateFamilyEvent,
  useUpdateFamilyEvent,
} from "@/hooks/usePersons";
import type { EventType, FamilyEvent, Person } from "@/types";

export const EVENT_TYPE_META: Record<
  EventType,
  { label: string; badgeVariant: "default" | "secondary" | "gold" | "outline" }
> = {
  birth: { label: "Birth", badgeVariant: "secondary" },
  marriage: { label: "Marriage", badgeVariant: "gold" },
  graduation: { label: "Graduation", badgeVariant: "secondary" },
  anniversary: { label: "Anniversary", badgeVariant: "gold" },
  achievement: { label: "Achievement", badgeVariant: "default" },
  reunion: { label: "Family Reunion", badgeVariant: "gold" },
  memorial: { label: "Memorial", badgeVariant: "outline" },
  custom: { label: "Custom Event", badgeVariant: "outline" },
};

const eventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Event title must be at least 2 characters.")
    .max(120, "Title is too long."),
  type: z.enum([
    "birth",
    "marriage",
    "graduation",
    "anniversary",
    "achievement",
    "reunion",
    "memorial",
    "custom",
  ]),
  date: z.string().min(1, "Please select an event date."),
  description: z.string().trim().max(800, "Description is too long.").optional(),
});

type EventFormValues = z.infer<typeof eventSchema>;

interface EventFormDialogProps {
  familyId: string;
  members: Person[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: FamilyEvent | null;
}

export function EventFormDialog({
  familyId,
  members,
  open,
  onOpenChange,
  event,
}: EventFormDialogProps) {
  const isEditing = Boolean(event);
  const createEvent = useCreateFamilyEvent(familyId);
  const updateEvent = useUpdateFamilyEvent(familyId);
  const isSubmitting = createEvent.isPending || updateEvent.isPending;

  const [selectedMemberIds, setSelectedMemberIds] = React.useState<string[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: "",
      type: "reunion",
      date: "",
      description: "",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset({
        title: event?.title ?? "",
        type: event?.type ?? "reunion",
        date: event?.date ?? "",
        description: event?.description ?? "",
      });
      setSelectedMemberIds(event?.relatedPersonIds ?? []);
    }
  }, [open, event, reset]);

  const toggleMember = (memberId: string, checked: boolean) => {
    setSelectedMemberIds((prev) =>
      checked
        ? prev.includes(memberId)
          ? prev
          : [...prev, memberId]
        : prev.filter((id) => id !== memberId)
    );
  };

  const onSubmit = (values: EventFormValues) => {
    const payload = {
      ...values,
      relatedPersonIds: selectedMemberIds,
    };

    if (isEditing && event) {
      updateEvent.mutate(
        { eventId: event.id, payload },
        { onSuccess: () => onOpenChange(false) }
      );
      return;
    }

    createEvent.mutate(payload, {
      onSuccess: () => onOpenChange(false),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Timeline Event" : "Add Family Event"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update details, date, or linked family members for this milestone."
              : "Record a meaningful moment in your family history."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="timeline-ev-title">
              Event Title <span className="text-destructive">*</span>
            </Label>
            <Input
              id="timeline-ev-title"
              autoFocus
              placeholder="e.g., Golden Wedding Anniversary"
              aria-invalid={Boolean(errors.title)}
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs font-medium text-destructive">
                {errors.title.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="timeline-ev-type">Event Type</Label>
              <Select id="timeline-ev-type" {...register("type")}>
                {Object.entries(EVENT_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timeline-ev-date">
                Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="timeline-ev-date"
                type="date"
                aria-invalid={Boolean(errors.date)}
                {...register("date")}
              />
              {errors.date && (
                <p className="text-xs font-medium text-destructive">
                  {errors.date.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="timeline-ev-desc">Description</Label>
            <Textarea
              id="timeline-ev-desc"
              rows={3}
              placeholder="Add location, memories, or context for future generations..."
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs font-medium text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          {members.length > 0 && (
            <div className="space-y-2">
              <Label>Linked Family Members</Label>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-border bg-ivory/60 p-3">
                <div className="grid gap-2 sm:grid-cols-2">
                  {members.map((member) => (
                    <Checkbox
                      key={member.id}
                      label={member.fullName}
                      checked={selectedMemberIds.includes(member.id)}
                      onChange={(e) => toggleMember(member.id, e.target.checked)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Add Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
