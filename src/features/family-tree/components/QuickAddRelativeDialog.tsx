import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
import { personsService } from "@/services/persons.service";
import { personKeys } from "@/hooks/usePersons";
import { familyKeys } from "@/hooks/useFamilies";
import type { Person, RelationshipType } from "@/types";

const quickSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Name is too long."),
  gender: z.enum(["male", "female", "other", "unspecified"]),
  birthDate: z.string().optional(),
  occupation: z.string().trim().max(100).optional(),
  birthplace: z.string().trim().max(120).optional(),
});

type QuickValues = z.infer<typeof quickSchema>;

export type QuickRelationKind = "parent" | "spouse" | "child";

const RELATION_COPY: Record<
  QuickRelationKind,
  { title: string; badge: string }
> = {
  parent: { title: "Add Parent", badge: "Parent" },
  spouse: { title: "Add Spouse / Partner", badge: "Spouse" },
  child: { title: "Add Child", badge: "Child" },
};

interface QuickAddRelativeDialogProps {
  familyId: string;
  anchorPerson: Person | null;
  relationKind: QuickRelationKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (person: Person) => void;
}

export function QuickAddRelativeDialog({
  familyId,
  anchorPerson,
  relationKind,
  open,
  onOpenChange,
  onCreated,
}: QuickAddRelativeDialogProps) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<QuickValues>({
    resolver: zodResolver(quickSchema),
    defaultValues: {
      fullName: "",
      gender: "unspecified",
      birthDate: "",
      occupation: "",
      birthplace: "",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset({
        fullName: "",
        gender: "unspecified",
        birthDate: "",
        occupation: "",
        birthplace: "",
      });
    }
  }, [open, reset]);

  if (!anchorPerson) return null;

  const targetGeneration =
    relationKind === "parent"
      ? Math.max(1, anchorPerson.generation - 1)
      : relationKind === "child"
      ? anchorPerson.generation + 1
      : anchorPerson.generation;

  const onSubmit = async (values: QuickValues) => {
    setSubmitting(true);
    try {
      const created = await personsService.create(familyId, {
        fullName: values.fullName,
        gender: values.gender,
        birthDate: values.birthDate || undefined,
        occupation: values.occupation || undefined,
        birthplace: values.birthplace || undefined,
        generation: targetGeneration,
      });

      let sourcePersonId = anchorPerson.id;
      let targetPersonId = created.id;
      let type: RelationshipType = "parent_child";

      if (relationKind === "parent") {
        sourcePersonId = created.id;
        targetPersonId = anchorPerson.id;
        type = "parent_child";
      } else if (relationKind === "child") {
        sourcePersonId = anchorPerson.id;
        targetPersonId = created.id;
        type = "parent_child";
      } else {
        sourcePersonId = anchorPerson.id;
        targetPersonId = created.id;
        type = "spouse";
      }

      await personsService.addRelationship(familyId, {
        sourcePersonId,
        targetPersonId,
        type,
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) }),
        queryClient.invalidateQueries({
          queryKey: personKeys.relationships(familyId),
        }),
        queryClient.invalidateQueries({ queryKey: familyKeys.detail(familyId) }),
        queryClient.invalidateQueries({ queryKey: familyKeys.all }),
        queryClient.invalidateQueries({ queryKey: familyKeys.dashboard }),
      ]);

      toast.success(
        `Added ${created.fullName} as ${RELATION_COPY[relationKind].badge.toLowerCase()} of ${anchorPerson.fullName}`
      );
      onOpenChange(false);
      onCreated?.(created);
    } catch (error) {
      toast.error("Could not add relative", {
        description:
          error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const copy = RELATION_COPY[relationKind];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            Creates a new member in Generation {targetGeneration} and links them
            to{" "}
            <span className="font-medium text-foreground">
              {anchorPerson.fullName}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="quick-name">
              Full Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="quick-name"
              autoFocus
              placeholder="e.g., Oliver Whitaker"
              aria-invalid={Boolean(errors.fullName)}
              {...register("fullName")}
            />
            {errors.fullName && (
              <p className="text-xs font-medium text-destructive">
                {errors.fullName.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-gender">Gender</Label>
              <Select id="quick-gender" {...register("gender")}>
                <option value="unspecified">Not specified</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-birth">Birth Date</Label>
              <Input id="quick-birth" type="date" {...register("birthDate")} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-occupation">Occupation</Label>
              <Input
                id="quick-occupation"
                placeholder="Optional"
                {...register("occupation")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-birthplace">Birthplace</Label>
              <Input
                id="quick-birthplace"
                placeholder="Optional"
                {...register("birthplace")}
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Add &amp; Connect
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
