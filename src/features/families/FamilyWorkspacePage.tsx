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
  Trash2,
  Users,
} from "lucide-react";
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
import { RoleBadge } from "@/components/common/RoleBadge";
import { useDeleteFamily, useFamily } from "@/hooks/useFamilies";
import { formatShortDate } from "@/lib/formatters";
import { FamilyFormDialog } from "./components/FamilyFormDialog";
import { DeleteFamilyDialog } from "./components/DeleteFamilyDialog";

export function FamilyWorkspacePage() {
  const { familyId } = useParams<{ familyId: string }>();
  const navigate = useNavigate();
  const { data: family, isLoading, isError, error } = useFamily(familyId);
  const deleteFamily = useDeleteFamily();

  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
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

  const canEdit = family.role === "owner" || family.role === "admin";
  const canDelete = family.role === "owner";

  const handleConfirmDelete = () => {
    deleteFamily.mutate(family.id, {
      onSuccess: () => {
        setDeleteOpen(false);
        navigate("/families");
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
          <Link to="/families">
            <ArrowLeft className="h-4 w-4" />
            All Family Trees
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {canEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditOpen(true)}
            >
              <Pencil className="h-4 w-4" />
              Edit Details
            </Button>
          )}
          {canDelete && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteOpen(true)}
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
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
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
            </div>

            <div className="flex flex-wrap gap-6 rounded-xl border border-border bg-ivory/70 px-5 py-3.5 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Members</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-serif text-xl font-semibold text-foreground">
                  <Users className="h-4 w-4 text-sage" />
                  {family.memberCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Generations</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-serif text-xl font-semibold text-foreground">
                  <GitBranch className="h-4 w-4 text-sage" />
                  {family.generationCount}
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

      {/* Workspace module links */}
      <div className="grid gap-5 md:grid-cols-3">
        <Card className="transition-colors hover:border-sage/70">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-sage-soft text-forest">
              <Network className="h-5 w-5" />
            </div>
            <CardTitle>Interactive Tree</CardTitle>
            <CardDescription>
              Explore generation-wise relationships with automatic ELK.js layout
              (Phase 3).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/tree">Preview Tree Route</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-colors hover:border-sage/70">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-sage-soft text-forest">
              <Clock3 className="h-5 w-5" />
            </div>
            <CardTitle>Family Timeline</CardTitle>
            <CardDescription>
              Document births, marriages, graduations, and reunions in order
              (Phase 4).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/timeline">Preview Timeline Route</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="transition-colors hover:border-sage/70">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-gold-soft text-[#5f4722]">
              <MailPlus className="h-5 w-5" />
            </div>
            <CardTitle>Collaborators</CardTitle>
            <CardDescription>
              Invite relatives and assign owner, admin, editor, or viewer roles
              (Phase 4).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="w-full">
              <Link to="/invitations">Preview Invitations Route</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <FamilyFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        family={family}
      />

      <DeleteFamilyDialog
        family={family}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onConfirm={handleConfirmDelete}
        isDeleting={deleteFamily.isPending}
      />
    </div>
  );
}
