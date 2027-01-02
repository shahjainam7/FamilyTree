import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MailPlus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/common/EmptyState";
import { RoleBadge } from "@/components/common/RoleBadge";
import { useNavigate } from "react-router-dom";
import { useFamilies } from "@/hooks/useFamilies";
import {
  useAcceptInvitation,
  useCancelInvitation,
  useDeclineInvitation,
  useFamilyMembers,
  useIncomingInvitations,
  useInvitations,
  useRemoveMember,
  useResendInvitation,
  useSendInvitation,
  useUpdateMemberRole,
} from "@/hooks/useInvitations";
import { formatRelativeDate, getInitials } from "@/lib/formatters";
import type { FamilyMemberAccess, FamilyRole, Invitation } from "@/types";

const inviteSchema = z.object({
  familyId: z.string().min(1, "Please select a family tree."),
  email: z.string().trim().email("Please enter a valid email address."),
  role: z.enum(["admin", "editor", "viewer"]),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

const ROLE_GUIDE: Array<{
  role: FamilyRole;
  summary: string;
}> = [
  {
    role: "owner",
    summary: "Full control, including deleting trees and managing billing.",
  },
  {
    role: "admin",
    summary: "Edit workspace details, invite relatives, and manage members.",
  },
  {
    role: "editor",
    summary: "Add or edit people, relationships, photos, and timeline events.",
  },
  {
    role: "viewer",
    summary: "Read-only access to view the family tree, profiles, and timeline.",
  },
];

export function InvitationsPage() {
  const navigate = useNavigate();
  const { data: families = [] } = useFamilies();
  const { data: invitations = [], isLoading } = useInvitations();
  const { data: incomingInvites = [] } = useIncomingInvitations();
  const acceptInvite = useAcceptInvitation();
  const declineInvite = useDeclineInvitation();
  const sendInvitation = useSendInvitation();
  const resendInvitation = useResendInvitation();
  const cancelInvitation = useCancelInvitation();

  const [cancellingInvite, setCancellingInvite] =
    React.useState<Invitation | null>(null);
  const [removingMember, setRemovingMember] =
    React.useState<FamilyMemberAccess | null>(null);
  const [resendingId, setResendingId] = React.useState<string | null>(null);
  const [selectedMembersFamilyId, setSelectedMembersFamilyId] =
    React.useState<string>("");
  const [updatingMembershipId, setUpdatingMembershipId] = React.useState<
    string | null
  >(null);
  const [notifyRoleChangeByEmail, setNotifyRoleChangeByEmail] =
    React.useState(true);

  React.useEffect(() => {
    if (families.length > 0 && !selectedMembersFamilyId) {
      setSelectedMembersFamilyId(families[0].id);
    }
  }, [families, selectedMembersFamilyId]);

  const effectiveMembersFamilyId =
    selectedMembersFamilyId || families[0]?.id || "";

  const activeMembersFamily = React.useMemo(
    () => families.find((f) => f.id === effectiveMembersFamilyId) ?? null,
    [families, effectiveMembersFamilyId]
  );
  const canManageRoles =
    activeMembersFamily?.role === "owner" ||
    activeMembersFamily?.role === "admin";

  const {
    data: activeMembers = [],
    isLoading: membersLoading,
    isError: membersError,
    error: membersErrorObj,
    refetch: refetchMembers,
  } = useFamilyMembers(effectiveMembersFamilyId || undefined);
  const updateMemberRole = useUpdateMemberRole(effectiveMembersFamilyId);
  const removeMember = useRemoveMember(effectiveMembersFamilyId);

  const handleConfirmRemoveMember = () => {
    if (!removingMember) return;
    removeMember.mutate(removingMember.membershipId, {
      onSuccess: () => setRemovingMember(null),
    });
  };

  const handleRoleChange = (
    membershipId: string,
    role: Exclude<FamilyRole, "owner">
  ) => {
    setUpdatingMembershipId(membershipId);
    updateMemberRole.mutate(
      { membershipId, role, notifyByEmail: notifyRoleChangeByEmail },
      { onSettled: () => setUpdatingMembershipId(null) }
    );
  };

  const invitableFamilies = React.useMemo(
    () => families.filter((f) => f.role === "owner" || f.role === "admin"),
    [families]
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: {
      familyId: "",
      email: "",
      role: "editor",
    },
  });

  React.useEffect(() => {
    if (invitableFamilies.length > 0) {
      reset((prev) => ({
        ...prev,
        familyId: prev.familyId || invitableFamilies[0].id,
      }));
    }
  }, [invitableFamilies, reset]);

  const pendingInvitations = React.useMemo(
    () => invitations.filter((inv) => inv.status === "pending"),
    [invitations]
  );
  const acceptedInvitations = React.useMemo(
    () => invitations.filter((inv) => inv.status === "accepted"),
    [invitations]
  );

  const onSubmit = (values: InviteFormValues) => {
    sendInvitation.mutate(values, {
      onSuccess: () => {
        reset({
          familyId: values.familyId,
          email: "",
          role: values.role,
        });
      },
    });
  };

  const handleResend = (id: string) => {
    setResendingId(id);
    resendInvitation.mutate(id, {
      onSettled: () => setResendingId(null),
    });
  };

  const handleConfirmCancel = () => {
    if (!cancellingInvite) return;
    cancelInvitation.mutate(cancellingInvite.id, {
      onSuccess: () => setCancellingInvite(null),
    });
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Invite relatives to explore or collaborate on your family trees with
        role-based permissions.
      </p>

      {/* Incoming invitations for this signed-in user */}
      {incomingInvites.length > 0 && (
        <Card className="border-gold/60 bg-gold-soft/35">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <MailPlus className="h-4 w-4 text-forest" />
              Invitations Waiting for You
            </CardTitle>
            <CardDescription>
              Accept an invitation below to join that family tree right away.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {incomingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {inv.familyName}
                    </p>
                    <RoleBadge role={inv.role} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Invited by {inv.invitedBy} · {formatRelativeDate(inv.sentAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={acceptInvite.isPending || declineInvite.isPending}
                    onClick={() =>
                      acceptInvite.mutate(inv.id, {
                        onSuccess: (accepted) =>
                          navigate(`/families/${accepted.familyId}`),
                      })
                    }
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={acceptInvite.isPending || declineInvite.isPending}
                    onClick={() => declineInvite.mutate(inv.id)}
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Send invitation form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MailPlus className="h-5 w-5 text-forest" />
              Send an Invitation
            </CardTitle>
            <CardDescription>
              Choose a family tree, enter your relative&apos;s email, and assign
              their permission level.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {invitableFamilies.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border bg-ivory/70 p-4 text-sm text-muted-foreground">
                You need Owner or Admin permissions on at least one family tree
                to send invitations.
              </p>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit)}
                className="space-y-4"
                noValidate
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-family">Family Tree</Label>
                    <Select id="invite-family" {...register("familyId")}>
                      {invitableFamilies.map((fam) => (
                        <option key={fam.id} value={fam.id}>
                          {fam.name}
                        </option>
                      ))}
                    </Select>
                    {errors.familyId && (
                      <p className="text-xs font-medium text-destructive">
                        {errors.familyId.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="invite-role">Permission Role</Label>
                    <Select id="invite-role" {...register("role")}>
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-1.5">
                    <Label htmlFor="invite-email">
                      Email Address <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="invite-email"
                      type="email"
                      placeholder="relative@example.com"
                      aria-invalid={Boolean(errors.email)}
                      {...register("email")}
                    />
                    {errors.email && (
                      <p className="text-xs font-medium text-destructive">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={sendInvitation.isPending}
                    className="sm:w-auto"
                  >
                    {sendInvitation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Send Invitation
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Right: Role guide */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-sage" />
              Role Permissions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {ROLE_GUIDE.map((item) => (
              <div
                key={item.role}
                className="flex flex-col gap-1 border-b border-border/60 pb-2.5 last:border-b-0 last:pb-0"
              >
                <div>
                  <RoleBadge role={item.role} />
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.summary}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Active Members & Invitations */}
      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">
            <Users className="h-3.5 w-3.5" />
            Active Members
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
              {activeMembers.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="pending">
            <Clock className="h-3.5 w-3.5" />
            Pending
            <Badge variant="gold" className="ml-1 px-1.5 py-0 text-[10px]">
              {pendingInvitations.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="accepted">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Accepted
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[10px]">
              {acceptedInvitations.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members" className="space-y-4">
          {families.length > 0 && (
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="w-full sm:w-72">
                <Select
                  aria-label="Select family tree to view members"
                  value={effectiveMembersFamilyId}
                  onChange={(e) => setSelectedMembersFamilyId(e.target.value)}
                  className="h-9 bg-ivory/70 font-medium"
                >
                  {families.map((fam) => (
                    <option key={fam.id} value={fam.id}>
                      {fam.name} ({fam.role})
                    </option>
                  ))}
                </Select>
              </div>
              {canManageRoles ? (
                <Checkbox
                  label="Notify member by email on role change"
                  checked={notifyRoleChangeByEmail}
                  onChange={(e) => setNotifyRoleChangeByEmail(e.target.checked)}
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  View-only list. Only Owners and Admins can change roles.
                </p>
              )}
            </div>
          )}

          {membersLoading ? (
            <Skeleton className="h-44 w-full rounded-xl" />
          ) : membersError ? (
            <EmptyState
              icon={<Users className="h-6 w-6 text-destructive" />}
              title="Could not load active members"
              description={
                membersErrorObj instanceof Error
                  ? membersErrorObj.message
                  : "Please try again in a moment."
              }
              action={
                <Button variant="outline" size="sm" onClick={() => refetchMembers()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry
                </Button>
              }
            />
          ) : activeMembers.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No active members found"
              description="Accepted collaborators for this family tree will appear here."
            />
          ) : (
            <Card className="overflow-hidden">
              <ul className="divide-y divide-border/70">
                {activeMembers.map((member) => {
                  const isOwner = member.role === "owner";
                  const isUpdating =
                    updatingMembershipId === member.membershipId;

                  return (
                    <li
                      key={member.membershipId}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="h-10 w-10 shrink-0 border-gold/40">
                          {member.avatarUrl && (
                            <AvatarImage
                              src={member.avatarUrl}
                              alt={member.fullName}
                            />
                          )}
                          <AvatarFallback className="bg-sage-soft text-xs font-semibold text-forest">
                            {getInitials(member.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {member.fullName}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {member.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center">
                        {canManageRoles && !isOwner ? (
                          <div className="flex items-center gap-2">
                            {isUpdating && (
                              <Loader2 className="h-4 w-4 animate-spin text-forest" />
                            )}
                            <Select
                              aria-label={`Role for ${member.fullName}`}
                              value={member.role}
                              disabled={isUpdating}
                              onChange={(e) =>
                                handleRoleChange(
                                  member.membershipId,
                                  e.target.value as Exclude<FamilyRole, "owner">
                                )
                              }
                              className="h-9 w-28 bg-ivory/70 text-xs font-medium"
                            >
                              <option value="admin">Admin</option>
                              <option value="editor">Editor</option>
                              <option value="viewer">Viewer</option>
                            </Select>
                            {(activeMembersFamily?.role === "owner" ||
                              member.role !== "admin") && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${member.fullName} from ${member.familyName}`}
                                title="Remove access"
                                onClick={() => setRemovingMember(member)}
                                className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        ) : (
                          <RoleBadge role={member.role} />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="pending">
          {isLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : pendingInvitations.length === 0 ? (
            <EmptyState
              icon={<MailPlus className="h-6 w-6" />}
              title="No pending invitations"
              description="All sent invitations have been accepted. Invite another relative using the form above."
            />
          ) : (
            <Card className="overflow-hidden">
              <ul className="divide-y divide-border/70">
                {pendingInvitations.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {inv.email}
                        </p>
                        <RoleBadge role={inv.role} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {inv.familyName} · Sent{" "}
                        {formatRelativeDate(inv.sentAt)} by {inv.invitedBy}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resendingId === inv.id}
                        onClick={() => handleResend(inv.id)}
                      >
                        {resendingId === inv.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        Resend
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setCancellingInvite(inv)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="accepted">
          {isLoading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : acceptedInvitations.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-6 w-6" />}
              title="No accepted invitations yet"
              description="Once relatives accept your invites, they'll appear here."
            />
          ) : (
            <Card className="overflow-hidden">
              <ul className="divide-y divide-border/70">
                {acceptedInvitations.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {inv.email}
                        </p>
                        <RoleBadge role={inv.role} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {inv.familyName} · Invited{" "}
                        {formatRelativeDate(inv.sentAt)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="self-start sm:self-center">
                      <CheckCircle2 className="h-3 w-3" />
                      Active Member
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Remove member access confirmation dialog */}
      <AlertDialog
        open={Boolean(removingMember)}
        onOpenChange={(open) => {
          if (!open) setRemovingMember(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove member access?</AlertDialogTitle>
            <AlertDialogDescription>
              This will revoke{" "}
              <span className="font-semibold text-foreground">
                {removingMember?.fullName}
              </span>
              &apos;s access to{" "}
              <span className="font-semibold text-foreground">
                {removingMember?.familyName}
              </span>
              . They will no longer be able to view or edit this family tree
              unless re-invited.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeMember.isPending}>
              Keep Member
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={removeMember.isPending}
              onClick={(e) => {
                e.preventDefault();
                handleConfirmRemoveMember();
              }}
            >
              {removeMember.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Remove Access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Cancel confirmation dialog */}
      <AlertDialog
        open={Boolean(cancellingInvite)}
        onOpenChange={(open) => {
          if (!open) setCancellingInvite(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel invitation?</AlertDialogTitle>
            <AlertDialogDescription>
              This will revoke the pending invite sent to{" "}
              <span className="font-semibold text-foreground">
                {cancellingInvite?.email}
              </span>{" "}
              for {cancellingInvite?.familyName}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelInvitation.isPending}>
              Keep Invite
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={cancelInvitation.isPending}
              onClick={(e) => {
                e.preventDefault();
                handleConfirmCancel();
              }}
            >
              {cancelInvitation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              Cancel Invitation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
