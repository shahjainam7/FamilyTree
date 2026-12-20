import { useEffect } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { useCreateFamily, useUpdateFamily } from "@/hooks/useFamilies";
import type { FamilyTree } from "@/types";
import { cn } from "@/lib/utils";

const familySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Family name must be at least 2 characters.")
    .max(80, "Family name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(8, "Please enter a brief description (at least 8 characters).")
    .max(260, "Description must be 260 characters or fewer."),
  originLocation: z
    .string()
    .trim()
    .max(100, "Location must be 100 characters or fewer.")
    .optional(),
  accentTone: z.enum(["forest", "sage", "gold", "terracotta"]),
});

type FamilyFormValues = z.infer<typeof familySchema>;

const TONE_OPTIONS: Array<{
  value: FamilyTree["accentTone"];
  label: string;
  swatch: string;
}> = [
  { value: "forest", label: "Forest", swatch: "bg-[#233D35]" },
  { value: "sage", label: "Sage", swatch: "bg-[#6C8066]" },
  { value: "gold", label: "Gold", swatch: "bg-[#B89355]" },
  { value: "terracotta", label: "Amber", swatch: "bg-[#8E5B43]" },
];

interface FamilyFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  family?: FamilyTree | null;
}

export function FamilyFormDialog({
  open,
  onOpenChange,
  family,
}: FamilyFormDialogProps) {
  const isEditing = Boolean(family);
  const createFamily = useCreateFamily();
  const updateFamily = useUpdateFamily();
  const isSubmitting = createFamily.isPending || updateFamily.isPending;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FamilyFormValues>({
    resolver: zodResolver(familySchema),
    defaultValues: {
      name: "",
      description: "",
      originLocation: "",
      accentTone: "forest",
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: family?.name ?? "",
        description: family?.description ?? "",
        originLocation: family?.originLocation ?? "",
        accentTone: family?.accentTone ?? "forest",
      });
    }
  }, [open, family, reset]);

  const selectedTone = watch("accentTone");

  const onSubmit = (values: FamilyFormValues) => {
    if (isEditing && family) {
      updateFamily.mutate(
        { id: family.id, payload: values },
        { onSuccess: () => onOpenChange(false) }
      );
      return;
    }

    createFamily.mutate(values, {
      onSuccess: () => onOpenChange(false),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Family Tree" : "Create Family Tree"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the title, story, or origin details for this family workspace."
              : "Start a new collaborative archive to organize generations, photos, and milestones."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="family-name">
              Family Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="family-name"
              placeholder="e.g., The Whitaker Heritage"
              autoFocus
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs font-medium text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="family-description">
              Description <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="family-description"
              placeholder="Share a brief overview of this family lineage or branch..."
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs font-medium text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="family-origin">Ancestral Origin (Optional)</Label>
            <Input
              id="family-origin"
              placeholder="e.g., Burlington, Vermont"
              aria-invalid={Boolean(errors.originLocation)}
              {...register("originLocation")}
            />
            {errors.originLocation && (
              <p className="text-xs font-medium text-destructive">
                {errors.originLocation.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Card Cover Accent</Label>
            <div className="grid grid-cols-4 gap-2">
              {TONE_OPTIONS.map((option) => {
                const active = selectedTone === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setValue("accentTone", option.value)}
                    aria-pressed={active}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-sage-soft/70 text-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-muted/60"
                    )}
                  >
                    <span
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-black/10",
                        option.swatch
                      )}
                    />
                    <span>{option.label}</span>
                  </button>
                );
              })}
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
              {isEditing ? "Save Changes" : "Create Family Tree"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
