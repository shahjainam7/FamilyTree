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
import { Checkbox } from "@/components/ui/checkbox";
import { personsService } from "@/services/persons.service";
import { personKeys } from "@/hooks/usePersons";
import { familyKeys } from "@/hooks/useFamilies";
import type { Person, Relationship, RelationshipType } from "@/types";

const quickSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Name is too long."),
    gender: z.enum(["male", "female", "other", "unspecified"]),
    birthDate: z.string().optional(),
    deathDate: z.string().optional(),
    birthTithi: z.string().trim().max(160, "Tithi text is too long.").optional(),
    deathTithi: z.string().trim().max(160, "Tithi text is too long.").optional(),
    isDeceased: z.boolean().optional(),
    birthOrder: z
      .string()
      .optional()
      .refine(
        (v) => {
          if (!v || !v.trim()) return true;
          const n = Number(v);
          return Number.isInteger(n) && n >= 1 && n <= 50;
        },
        { message: "Order must be a whole number from 1 to 50." }
      ),
    occupation: z.string().trim().max(100).optional(),
    birthplace: z.string().trim().max(120).optional(),
  })
  .refine(
    (values) => {
      if (!values.birthDate || !values.deathDate) return true;
      return values.deathDate >= values.birthDate;
    },
    {
      message: "Death date cannot be earlier than birth date.",
      path: ["deathDate"],
    }
  );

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
  members?: Person[];
  relationships?: Relationship[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (person: Person) => void;
}

export function QuickAddRelativeDialog({
  familyId,
  anchorPerson,
  relationKind,
  members = [],
  relationships = [],
  open,
  onOpenChange,
  onCreated,
}: QuickAddRelativeDialogProps) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = React.useState(false);
  const [coParentId, setCoParentId] = React.useState<string>("");
  const [linkAsSpouse, setLinkAsSpouse] = React.useState<boolean>(true);
  const [linkChildIds, setLinkChildIds] = React.useState<string[]>([]);
  const [edgeKind, setEdgeKind] = React.useState<
    "parent_child" | "adoptive_parent" | "step_parent"
  >("parent_child");

  const memberMap = React.useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const anchorSpouses = React.useMemo(() => {
    if (!anchorPerson) return [];
    const seen = new Set<string>();
    const list: Array<{ person: Person; type: "spouse" | "former_spouse" }> = [];
    for (const rel of relationships) {
      if (rel.type !== "spouse" && rel.type !== "former_spouse") continue;
      if (rel.sourcePersonId !== anchorPerson.id && rel.targetPersonId !== anchorPerson.id) continue;
      const otherId =
        rel.sourcePersonId === anchorPerson.id
          ? rel.targetPersonId
          : rel.sourcePersonId;
      const person = memberMap.get(otherId);
      if (person && !seen.has(person.id)) {
        seen.add(person.id);
        list.push({ person, type: rel.type });
      }
    }
    return list;
  }, [anchorPerson, relationships, memberMap]);

  const anchorParents = React.useMemo(() => {
    if (!anchorPerson) return [];
    const seen = new Set<string>();
    const list: Person[] = [];
    for (const rel of relationships) {
      if (
        rel.type !== "parent_child" &&
        rel.type !== "adoptive_parent" &&
        rel.type !== "step_parent"
      ) {
        continue;
      }
      if (rel.targetPersonId !== anchorPerson.id) continue;
      const parent = memberMap.get(rel.sourcePersonId);
      if (parent && !seen.has(parent.id)) {
        seen.add(parent.id);
        list.push(parent);
      }
    }
    return list;
  }, [anchorPerson, relationships, memberMap]);

  const anchorChildren = React.useMemo(() => {
    if (!anchorPerson) return [];
    const seen = new Set<string>();
    const list: Person[] = [];
    for (const rel of relationships) {
      if (
        rel.type !== "parent_child" &&
        rel.type !== "adoptive_parent" &&
        rel.type !== "step_parent"
      ) {
        continue;
      }
      if (rel.sourcePersonId !== anchorPerson.id) continue;
      const child = memberMap.get(rel.targetPersonId);
      if (child && !seen.has(child.id)) {
        seen.add(child.id);
        list.push(child);
      }
    }
    return list;
  }, [anchorPerson, relationships, memberMap]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<QuickValues>({
    resolver: zodResolver(quickSchema),
    defaultValues: {
      fullName: "",
      gender: "unspecified",
      birthDate: "",
      deathDate: "",
      birthTithi: "",
      deathTithi: "",
      isDeceased: false,
      birthOrder: "",
      occupation: "",
      birthplace: "",
    },
  });

  const isDeceasedChecked = Boolean(watch("isDeceased"));

  React.useEffect(() => {
    if (open) {
      reset({
        fullName: "",
        gender: "unspecified",
        birthDate: "",
        deathDate: "",
        birthTithi: "",
        deathTithi: "",
        isDeceased: false,
        birthOrder: "",
        occupation: "",
        birthplace: "",
      });
      const currentSpouse =
        anchorSpouses.find((s) => s.type === "spouse") ?? anchorSpouses[0];
      setCoParentId(currentSpouse?.person.id ?? "");
      setLinkAsSpouse(true);
      setLinkChildIds(anchorChildren.map((c) => c.id));
      setEdgeKind("parent_child");
    }
  }, [open, reset, anchorSpouses, anchorChildren]);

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
      const parsedOrder =
        values.birthOrder && values.birthOrder.trim()
          ? Number(values.birthOrder)
          : undefined;
      const created = await personsService.create(familyId, {
        fullName: values.fullName,
        gender: values.gender,
        birthDate: values.birthDate || undefined,
        deathDate: values.isDeceased ? values.deathDate || undefined : undefined,
        birthTithi: values.birthTithi || undefined,
        deathTithi: values.isDeceased ? values.deathTithi || undefined : undefined,
        isDeceased: Boolean(
          values.isDeceased || values.deathDate || values.deathTithi
        ),
        birthOrder: parsedOrder,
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
        type = edgeKind;
      } else if (relationKind === "child") {
        sourcePersonId = anchorPerson.id;
        targetPersonId = created.id;
        type = edgeKind;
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

      // Automatically link child to the selected co-parent (spouse) so both parents connect cleanly
      if (relationKind === "child" && coParentId) {
        await personsService.addRelationship(familyId, {
          sourcePersonId: coParentId,
          targetPersonId: created.id,
          type: edgeKind,
        });
      }

      // If adding a second parent, optionally link them as spouses with the existing parent
      if (
        relationKind === "parent" &&
        linkAsSpouse &&
        anchorParents.length === 1
      ) {
        await personsService.addRelationship(familyId, {
          sourcePersonId: anchorParents[0].id,
          targetPersonId: created.id,
          type: "spouse",
        });
      }

      // If adding a spouse to a parent who already has child(ren), link the selected
      // existing child(ren) to the new spouse so both parents are connected in the DB
      if (relationKind === "spouse" && linkChildIds.length > 0) {
        for (const childId of linkChildIds) {
          await personsService.addRelationship(familyId, {
            sourcePersonId: created.id,
            targetPersonId: childId,
            type: "parent_child",
          });
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) }),
        queryClient.invalidateQueries({
          queryKey: personKeys.relationships(familyId),
        }),
        queryClient.invalidateQueries({ queryKey: familyKeys.detail(familyId) }),
        queryClient.invalidateQueries({ queryKey: familyKeys.all }),
        queryClient.invalidateQueries({ queryKey: familyKeys.dashboard }),
      ]);

      const coParentName =
        relationKind === "child" && coParentId
          ? memberMap.get(coParentId)?.fullName
          : undefined;
      const linkedChildrenCount =
        relationKind === "spouse" ? linkChildIds.length : 0;

      toast.success(
        coParentName
          ? `Added ${created.fullName} as child of ${anchorPerson.fullName} & ${coParentName}`
          : linkedChildrenCount > 0
          ? `Added ${created.fullName} as spouse of ${anchorPerson.fullName} and linked ${linkedChildrenCount} existing ${linkedChildrenCount === 1 ? "child" : "children"}`
          : `Added ${created.fullName} as ${RELATION_COPY[relationKind].badge.toLowerCase()} of ${anchorPerson.fullName}`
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

          <div className="space-y-1.5">
            <Label htmlFor="quick-gender">Gender</Label>
            <Select id="quick-gender" {...register("gender")}>
              <option value="unspecified">Not specified</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="quick-birth">Birth Date</Label>
              <Input id="quick-birth" type="date" {...register("birthDate")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-birth-tithi">
                Birth Tithi{" "}
                <span className="font-normal text-muted-foreground">(Optional)</span>
              </Label>
              <Input
                id="quick-birth-tithi"
                placeholder="e.g., Kartik Shukla Purnima"
                {...register("birthTithi")}
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-border bg-ivory/70 p-3">
            <Checkbox
              label="No longer living (Deceased)"
              checked={isDeceasedChecked}
              onChange={(e) => {
                const checked = e.target.checked;
                setValue("isDeceased", checked);
                if (!checked) {
                  setValue("deathDate", "");
                  setValue("deathTithi", "");
                }
              }}
            />
            {isDeceasedChecked && (
              <div className="grid grid-cols-1 gap-2.5 pt-0.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="quick-death">
                    Death Date{" "}
                    <span className="font-normal text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    id="quick-death"
                    type="date"
                    className="bg-card"
                    aria-invalid={Boolean(errors.deathDate)}
                    {...register("deathDate")}
                  />
                  {errors.deathDate && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.deathDate.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="quick-death-tithi">
                    Death Tithi{" "}
                    <span className="font-normal text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    id="quick-death-tithi"
                    className="bg-card"
                    placeholder="e.g., Shravan Vad Amavasya"
                    {...register("deathTithi")}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="quick-order">
              Birth / Display Order{" "}
              <span className="font-normal text-muted-foreground">
                (Optional — use if birth date is unknown)
              </span>
            </Label>
            <Input
              id="quick-order"
              type="number"
              min={1}
              max={50}
              placeholder="1 = eldest, 2 = second, 3 = third..."
              aria-invalid={Boolean(errors.birthOrder)}
              {...register("birthOrder")}
            />
            {errors.birthOrder && (
              <p className="text-xs font-medium text-destructive">
                {errors.birthOrder.message}
              </p>
            )}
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

          {(relationKind === "parent" || relationKind === "child") && (
            <div className="space-y-1.5">
              <Label htmlFor="quick-edge-kind">Connection Type</Label>
              <Select
                id="quick-edge-kind"
                value={edgeKind}
                onChange={(e) =>
                  setEdgeKind(
                    e.target.value as
                      | "parent_child"
                      | "adoptive_parent"
                      | "step_parent"
                  )
                }
              >
                <option value="parent_child">Biological</option>
                <option value="adoptive_parent">Adoptive</option>
                <option value="step_parent">Step</option>
              </Select>
            </div>
          )}

          {relationKind === "child" && anchorSpouses.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-border bg-ivory/70 p-3">
              <Label htmlFor="quick-coparent">Also link as child of</Label>
              <Select
                id="quick-coparent"
                value={coParentId}
                onChange={(e) => setCoParentId(e.target.value)}
              >
                {anchorSpouses.map(({ person, type }) => (
                  <option key={person.id} value={person.id}>
                    {person.fullName}
                    {type === "former_spouse" ? " (Former Spouse)" : " (Spouse)"}
                  </option>
                ))}
                <option value="">None (link to {anchorPerson.fullName} only)</option>
              </Select>
            </div>
          )}

          {relationKind === "parent" && anchorParents.length === 1 && (
            <div className="rounded-lg border border-border bg-ivory/70 p-3">
              <Checkbox
                label={`Also link as spouse/partner of ${anchorParents[0].fullName}`}
                checked={linkAsSpouse}
                onChange={(e) => setLinkAsSpouse(e.target.checked)}
              />
            </div>
          )}

          {relationKind === "spouse" && anchorChildren.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border bg-ivory/70 p-3">
              <p className="text-xs font-semibold text-foreground">
                Also link as parent of existing{" "}
                {anchorChildren.length === 1 ? "child" : "children"}
              </p>
              <div className="max-h-32 space-y-1.5 overflow-y-auto">
                {anchorChildren.map((child) => (
                  <Checkbox
                    key={child.id}
                    label={child.fullName}
                    checked={linkChildIds.includes(child.id)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setLinkChildIds((prev) =>
                        checked
                          ? prev.includes(child.id)
                            ? prev
                            : [...prev, child.id]
                          : prev.filter((id) => id !== child.id)
                      );
                    }}
                  />
                ))}
              </div>
            </div>
          )}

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
