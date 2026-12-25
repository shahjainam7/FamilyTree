import * as React from "react";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useAddRelationship } from "@/hooks/usePersons";
import type { Person, RelationshipType } from "@/types";

type RelationKind =
  | "parent"
  | "child"
  | "spouse"
  | "adoptive_parent"
  | "step_parent";

interface AddRelationshipDialogProps {
  familyId: string;
  currentPerson: Person;
  members: Person[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddRelationshipDialog({
  familyId,
  currentPerson,
  members,
  open,
  onOpenChange,
}: AddRelationshipDialogProps) {
  const addRelationship = useAddRelationship(familyId);
  const candidates = React.useMemo(
    () => members.filter((m) => m.id !== currentPerson.id),
    [members, currentPerson.id]
  );

  const [kind, setKind] = React.useState<RelationKind>("parent");
  const [targetId, setTargetId] = React.useState<string>("");
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setKind("parent");
      setTargetId(candidates[0]?.id ?? "");
      setError(null);
    }
  }, [open, candidates]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetId) {
      setError("Please select a family member.");
      return;
    }
    setError(null);

    let sourcePersonId = currentPerson.id;
    let targetPersonId = targetId;
    let type: RelationshipType = "parent_child";

    if (kind === "parent") {
      sourcePersonId = targetId;
      targetPersonId = currentPerson.id;
      type = "parent_child";
    } else if (kind === "adoptive_parent") {
      sourcePersonId = targetId;
      targetPersonId = currentPerson.id;
      type = "adoptive_parent";
    } else if (kind === "step_parent") {
      sourcePersonId = targetId;
      targetPersonId = currentPerson.id;
      type = "step_parent";
    } else if (kind === "child") {
      sourcePersonId = currentPerson.id;
      targetPersonId = targetId;
      type = "parent_child";
    } else if (kind === "spouse") {
      sourcePersonId = currentPerson.id;
      targetPersonId = targetId;
      type = "spouse";
    }

    addRelationship.mutate(
      { sourcePersonId, targetPersonId, type },
      {
        onSuccess: () => onOpenChange(false),
        onError: (err) => setError(err.message),
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Relationship</DialogTitle>
          <DialogDescription>
            Connect another member in this family tree to{" "}
            <span className="font-medium text-foreground">
              {currentPerson.fullName}
            </span>
            .
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="rel-kind">Relationship Type</Label>
            <Select
              id="rel-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as RelationKind)}
            >
              <option value="parent">Parent of {currentPerson.fullName}</option>
              <option value="adoptive_parent">
                Adoptive Parent of {currentPerson.fullName}
              </option>
              <option value="step_parent">
                Step-Parent of {currentPerson.fullName}
              </option>
              <option value="spouse">Spouse / Partner</option>
              <option value="child">Child of {currentPerson.fullName}</option>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="rel-person">Select Member</Label>
            <Select
              id="rel-person"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              disabled={candidates.length === 0}
            >
              {candidates.length === 0 ? (
                <option value="">No other members available</option>
              ) : (
                candidates.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} (Gen {member.generation})
                  </option>
                ))
              )}
            </Select>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={addRelationship.isPending || candidates.length === 0}
            >
              {addRelationship.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Link Member
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
