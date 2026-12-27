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
import { useCreatePerson, useUpdatePerson } from "@/hooks/usePersons";
import type { Person } from "@/types";
import { getInitials } from "@/lib/formatters";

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
  const createPerson = useCreatePerson(familyId);
  const updatePerson = useUpdatePerson(familyId);
  const isSubmitting = createPerson.isPending || updatePerson.isPending;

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
    }
  }, [open, person, defaultGeneration, reset]);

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

  const onSubmit = (values: PersonFormValues) => {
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

    if (isEditing && person) {
      updatePerson.mutate(
        { personId: person.id, payload },
        { onSuccess: () => onOpenChange(false) }
      );
      return;
    }

    createPerson.mutate(payload, {
      onSuccess: () => onOpenChange(false),
    });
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
