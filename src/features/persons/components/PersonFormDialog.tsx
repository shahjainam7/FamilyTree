import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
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
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  personKeys,
  useFamilyPersons,
  useFamilyRelationships,
} from "@/hooks/usePersons";
import { familyKeys } from "@/hooks/useFamilies";
import { personsService } from "@/services/persons.service";
import type { Person, Relationship } from "@/types";
import { getInitials } from "@/lib/formatters";

const EMPTY_MEMBERS: Person[] = [];
const EMPTY_RELS: Relationship[] = [];

function isParentEdge(type: Relationship["type"]): boolean {
  return (
    type === "parent_child" ||
    type === "adoptive_parent" ||
    type === "step_parent"
  );
}

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const personSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name is too long."),
    gender: z.enum(["male", "female", "other", "unspecified"]),
    generation: z.coerce
      .number()
      .int("Generation must be a whole number.")
      .min(1, "Generation must be at least 1.")
      .max(20, "Generation cannot exceed 20."),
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
    birthDate: z.string().optional(),
    deathDate: z.string().optional(),
    birthTithi: z.string().trim().max(160, "Tithi text is too long.").optional(),
    deathTithi: z.string().trim().max(160, "Tithi text is too long.").optional(),
    isDeceased: z.boolean().optional(),
    birthplace: z.string().trim().max(120, "Birthplace is too long.").optional(),
    occupation: z.string().trim().max(100, "Occupation is too long.").optional(),
    biography: z
      .string()
      .trim()
      .max(1200, "Biography must be 1200 characters or fewer.")
      .optional(),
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

type PersonFormValues = z.infer<typeof personSchema>;

interface PersonFormDialogProps {
  familyId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  person?: Person | null;
  defaultGeneration?: number;
}

export function PersonFormDialog({
  familyId,
  open,
  onOpenChange,
  person,
  defaultGeneration = 1,
}: PersonFormDialogProps) {
  const isEditing = Boolean(person);
  const queryClient = useQueryClient();
  const { data: members = EMPTY_MEMBERS } = useFamilyPersons(
    open ? familyId : undefined
  );
  const { data: relationships = EMPTY_RELS } = useFamilyRelationships(
    open ? familyId : undefined
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [parent1Id, setParent1Id] = React.useState("");
  const [parent2Id, setParent2Id] = React.useState("");
  const [linkAsParentOfId, setLinkAsParentOfId] = React.useState("");
  const [parentEdgeType, setParentEdgeType] = React.useState<
    "parent_child" | "adoptive_parent" | "step_parent"
  >("parent_child");

  const candidateMembers = React.useMemo(
    () =>
      members
        .filter((m) => m.id !== person?.id)
        .sort((a, b) =>
          a.generation !== b.generation
            ? a.generation - b.generation
            : a.fullName.localeCompare(b.fullName)
        ),
    [members, person?.id]
  );

  // Current parent relationship rows when editing an existing member
  const currentParentRels = React.useMemo(() => {
    if (!person) return [];
    return relationships.filter(
      (r) => isParentEdge(r.type) && r.targetPersonId === person.id
    );
  }, [relationships, person]);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [photoPreview, setPhotoPreview] = React.useState<string | undefined>(
    undefined
  );
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PersonFormValues>({
    resolver: zodResolver(personSchema),
    defaultValues: {
      fullName: "",
      gender: "unspecified",
      generation: defaultGeneration,
      birthOrder: "",
      birthDate: "",
      deathDate: "",
      birthTithi: "",
      deathTithi: "",
      isDeceased: false,
      birthplace: "",
      occupation: "",
      biography: "",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset({
        fullName: person?.fullName ?? "",
        gender: person?.gender ?? "unspecified",
        generation: person?.generation ?? defaultGeneration,
        birthOrder: person?.birthOrder != null ? String(person.birthOrder) : "",
        birthDate: person?.birthDate ?? "",
        deathDate: person?.deathDate ?? "",
        birthTithi: person?.birthTithi ?? "",
        deathTithi: person?.deathTithi ?? "",
        isDeceased: Boolean(
          person?.isDeceased || person?.deathDate || person?.deathTithi
        ),
        birthplace: person?.birthplace ?? "",
        occupation: person?.occupation ?? "",
        biography: person?.biography ?? "",
      });
      setPhotoPreview(person?.photoUrl);
      setPhotoError(null);
      setParent1Id(currentParentRels[0]?.sourcePersonId ?? "");
      setParent2Id(currentParentRels[1]?.sourcePersonId ?? "");
      setLinkAsParentOfId("");
      setParentEdgeType(
        currentParentRels[0]?.type === "adoptive_parent" ||
          currentParentRels[0]?.type === "step_parent"
          ? currentParentRels[0].type
          : "parent_child"
      );
    }
  }, [open, person, defaultGeneration, reset, currentParentRels]);

  // All spouses / former spouses connected to the selected parent
  const parent1Spouses = React.useMemo(() => {
    if (!parent1Id) return [];
    const memberMap = new Map(members.map((m) => [m.id, m]));
    const seen = new Set<string>();
    const list: Array<{ person: Person; type: "spouse" | "former_spouse" }> = [];

    for (const rel of relationships) {
      if (rel.type !== "spouse" && rel.type !== "former_spouse") continue;
      if (rel.sourcePersonId !== parent1Id && rel.targetPersonId !== parent1Id) {
        continue;
      }
      const otherId =
        rel.sourcePersonId === parent1Id
          ? rel.targetPersonId
          : rel.sourcePersonId;
      if (otherId === person?.id || seen.has(otherId)) continue;
      const other = memberMap.get(otherId);
      if (other) {
        seen.add(otherId);
        list.push({ person: other, type: rel.type });
      }
    }
    return list;
  }, [parent1Id, relationships, members, person?.id]);

  const selectedParent1 = React.useMemo(
    () => members.find((m) => m.id === parent1Id) ?? null,
    [members, parent1Id]
  );

  const handleParent1Change = (nextId: string) => {
    setParent1Id(nextId);
    if (!nextId) {
      setParent2Id("");
      return;
    }
    setLinkAsParentOfId("");

    // Pre-select the active spouse of the chosen parent (or first spouse if only former)
    const matching = relationships.filter(
      (r) =>
        (r.type === "spouse" || r.type === "former_spouse") &&
        (r.sourcePersonId === nextId || r.targetPersonId === nextId)
    );
    const preferred =
      matching.find((r) => r.type === "spouse") ?? matching[0] ?? null;
    if (preferred) {
      const spouseId =
        preferred.sourcePersonId === nextId
          ? preferred.targetPersonId
          : preferred.sourcePersonId;
      setParent2Id(spouseId !== person?.id ? spouseId : "");
    } else {
      setParent2Id("");
    }
  };

  const currentName = watch("fullName");
  const isDeceasedChecked = Boolean(watch("isDeceased"));

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError(null);
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a valid image file (PNG, JPG, or WebP).");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError("Profile photo must be smaller than 2 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.onerror = () => setPhotoError("Could not read the selected image.");
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview(undefined);
    setPhotoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const onSubmit = async (values: PersonFormValues) => {
    if (photoError) return;
    const parsedOrder =
      values.birthOrder && values.birthOrder.trim()
        ? Number(values.birthOrder)
        : undefined;
    const payload = {
      ...values,
      birthOrder: parsedOrder,
      birthDate: values.birthDate || undefined,
      deathDate: values.isDeceased ? values.deathDate || undefined : undefined,
      birthTithi: values.birthTithi || undefined,
      deathTithi: values.isDeceased ? values.deathTithi || undefined : undefined,
      isDeceased: Boolean(
        values.isDeceased || values.deathDate || values.deathTithi
      ),
      photoUrl: photoPreview ?? "",
    };

    const desiredParentIds = Array.from(
      new Set([parent1Id, parent2Id].filter(Boolean))
    );

    setIsSubmitting(true);
    try {
      if (isEditing && person) {
        await personsService.update(person.id, payload);

        // Sync parent links: remove parents that were cleared/replaced OR whose
        // connection type changed (biological / adoptive / step), then insert desired links.
        const toRemove = currentParentRels.filter(
          (r) =>
            !desiredParentIds.includes(r.sourcePersonId) ||
            r.type !== parentEdgeType
        );
        const keptParentIds = currentParentRels
          .filter(
            (r) =>
              desiredParentIds.includes(r.sourcePersonId) &&
              r.type === parentEdgeType
          )
          .map((r) => r.sourcePersonId);
        const toAdd = desiredParentIds.filter(
          (pid) => !keptParentIds.includes(pid)
        );

        for (const rel of toRemove) {
          await personsService.removeRelationship(rel.id);
        }
        for (const pid of toAdd) {
          await personsService.addRelationship(familyId, {
            sourcePersonId: pid,
            targetPersonId: person.id,
            type: parentEdgeType,
          });
        }

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) }),
          queryClient.invalidateQueries({ queryKey: personKeys.detail(person.id) }),
          queryClient.invalidateQueries({
            queryKey: personKeys.relationships(familyId),
          }),
          queryClient.invalidateQueries({ queryKey: familyKeys.detail(familyId) }),
          queryClient.invalidateQueries({ queryKey: familyKeys.all }),
          queryClient.invalidateQueries({ queryKey: familyKeys.dashboard }),
        ]);

        toast.success(`${values.fullName} updated`);
        onOpenChange(false);
        return;
      }

      const created = await personsService.create(familyId, payload);

      // Connect new member to selected parent(s)
      for (const pid of desiredParentIds) {
        await personsService.addRelationship(familyId, {
          sourcePersonId: pid,
          targetPersonId: created.id,
          type: parentEdgeType,
        });
      }

      // Or connect new member as a parent of an existing member
      if (!desiredParentIds.length && linkAsParentOfId) {
        await personsService.addRelationship(familyId, {
          sourcePersonId: created.id,
          targetPersonId: linkAsParentOfId,
          type: parentEdgeType,
        });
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

      toast.success(`${created.fullName} added to the family`);
      onOpenChange(false);
    } catch (error) {
      toast.error(
        isEditing ? "Could not update profile" : "Could not add family member",
        {
          description:
            error instanceof Error ? error.message : "Please try again.",
        }
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Family Member" : "Add Family Member"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update biography, life dates, or portrait photo for this relative."
              : "Record a new member in this family workspace with their core details and portrait."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {/* Photo upload with live preview */}
          <div className="flex flex-col items-start gap-4 rounded-xl border border-border bg-ivory/70 p-4 sm:flex-row sm:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-gold/50 bg-sage-soft text-lg font-semibold text-forest">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt={currentName || "Member preview"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(currentName || "New Member")}</span>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Profile Photo
                </p>
                <p className="text-xs text-muted-foreground">
                  PNG, JPG, or WebP up to 2 MB. Previewed before saving.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoChange}
                  className="sr-only"
                  id="person-photo-upload"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  {photoPreview ? "Change Photo" : "Upload Photo"}
                </Button>
                {photoPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleRemovePhoto}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    Remove
                  </Button>
                )}
              </div>
              {photoError && (
                <p className="text-xs font-medium text-destructive">
                  {photoError}
                </p>
              )}
            </div>
          </div>

          {/* Core details grid */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="person-fullname">
                Full Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="person-fullname"
                placeholder="e.g., Clara Whitaker"
                autoFocus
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
              <Label htmlFor="person-gender">Gender</Label>
              <Select id="person-gender" {...register("gender")}>
                <option value="unspecified">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="person-generation">
                Generation <span className="text-destructive">*</span>
              </Label>
              <Input
                id="person-generation"
                type="number"
                min={1}
                max={20}
                aria-invalid={Boolean(errors.generation)}
                {...register("generation")}
              />
              {errors.generation && (
                <p className="text-xs font-medium text-destructive">
                  {errors.generation.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="person-birth-order">
                Birth / Display Order{" "}
                <span className="font-normal text-muted-foreground">(Optional)</span>
              </Label>
              <Input
                id="person-birth-order"
                type="number"
                min={1}
                max={50}
                placeholder="1 = eldest, 2 = second..."
                aria-invalid={Boolean(errors.birthOrder)}
                {...register("birthOrder")}
              />
              {errors.birthOrder && (
                <p className="text-xs font-medium text-destructive">
                  {errors.birthOrder.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="person-birth">Birth Date</Label>
              <Input
                id="person-birth"
                type="date"
                aria-invalid={Boolean(errors.birthDate)}
                {...register("birthDate")}
              />
              {errors.birthDate && (
                <p className="text-xs font-medium text-destructive">
                  {errors.birthDate.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="person-birth-tithi">
                Birth Tithi{" "}
                <span className="font-normal text-muted-foreground">(Hindu Calendar)</span>
              </Label>
              <Input
                id="person-birth-tithi"
                placeholder="e.g., Kartik Shukla Purnima"
                {...register("birthTithi")}
              />
            </div>

            <div className="space-y-2.5 rounded-lg border border-border bg-ivory/70 p-3.5 sm:col-span-2">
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
                <div className="grid gap-3 pt-0.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="person-death">
                      Death Date{" "}
                      <span className="font-normal text-muted-foreground">(Optional)</span>
                    </Label>
                    <Input
                      id="person-death"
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
                  <div className="space-y-1.5">
                    <Label htmlFor="person-death-tithi">
                      Death Tithi{" "}
                      <span className="font-normal text-muted-foreground">(Hindu Calendar)</span>
                    </Label>
                    <Input
                      id="person-death-tithi"
                      className="bg-card"
                      placeholder="e.g., Shravan Vad Amavasya"
                      {...register("deathTithi")}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="person-birthplace">Birthplace</Label>
              <Input
                id="person-birthplace"
                placeholder="e.g., Burlington, VT"
                {...register("birthplace")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="person-occupation">Occupation</Label>
              <Input
                id="person-occupation"
                placeholder="e.g., Schoolteacher"
                {...register("occupation")}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="person-bio">Biography</Label>
              <Textarea
                id="person-bio"
                rows={4}
                placeholder="Share stories, milestones, or memories about this person..."
                aria-invalid={Boolean(errors.biography)}
                {...register("biography")}
              />
              {errors.biography && (
                <p className="text-xs font-medium text-destructive">
                  {errors.biography.message}
                </p>
              )}
            </div>

            {candidateMembers.length > 0 && (
              <div className="space-y-3 rounded-xl border border-border bg-ivory/70 p-4 sm:col-span-2">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Family Connection
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isEditing
                      ? "Update which parent(s) this member is connected to in the tree."
                      : "Connect this member as a child of existing parent(s) — or as a parent of an existing member."}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="person-parent-1">Parent (Optional)</Label>
                    <Select
                      id="person-parent-1"
                      className="bg-card"
                      value={parent1Id}
                      onChange={(e) => handleParent1Change(e.target.value)}
                    >
                      <option value="">None</option>
                      {candidateMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} (Gen {m.generation})
                        </option>
                      ))}
                    </Select>
                  </div>

                  {(parent1Id || linkAsParentOfId) && (
                    <div className="space-y-1.5">
                      <Label htmlFor="person-parent-edge-type">
                        Connection Type
                      </Label>
                      <Select
                        id="person-parent-edge-type"
                        className="bg-card"
                        value={parentEdgeType}
                        onChange={(e) =>
                          setParentEdgeType(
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

                  {parent1Id && parent1Spouses.length > 0 && (
                    <div className="space-y-1.5 rounded-lg border border-border/80 bg-card/80 p-3">
                      <Label htmlFor="person-parent-2">
                        Also link with spouse / partner
                      </Label>
                      <Select
                        id="person-parent-2"
                        className="bg-card"
                        value={parent2Id}
                        onChange={(e) => setParent2Id(e.target.value)}
                      >
                        {parent1Spouses.map(({ person: spouse, type }) => (
                          <option key={spouse.id} value={spouse.id}>
                            {spouse.fullName}
                            {type === "former_spouse"
                              ? " (Former Spouse)"
                              : " (Spouse)"}
                          </option>
                        ))}
                        <option value="">
                          None (link to {selectedParent1?.fullName ?? "parent"} only)
                        </option>
                      </Select>
                    </div>
                  )}
                </div>

                {!isEditing && !parent1Id && !parent2Id && (
                  <div className="space-y-1.5 border-t border-border/60 pt-3">
                    <Label htmlFor="person-child-link">
                      Or add as Parent of existing member (Optional)
                    </Label>
                    <Select
                      id="person-child-link"
                      className="bg-card"
                      value={linkAsParentOfId}
                      onChange={(e) => setLinkAsParentOfId(e.target.value)}
                    >
                      <option value="">None (standalone member)</option>
                      {candidateMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} (Gen {m.generation})
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>
            )}
          </div>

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
              {isEditing ? "Save Profile" : "Add Member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
