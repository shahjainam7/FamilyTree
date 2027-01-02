import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  invitationsService,
  type CreateInvitationPayload,
} from "@/services/invitations.service";
import { familyKeys } from "./useFamilies";

import type { FamilyRole } from "@/types";

export const invitationKeys = {
  all: ["invitations"] as const,
  incoming: ["invitations", "incoming"] as const,
  members: (familyId: string) => ["families", familyId, "members"] as const,
};

export function useIncomingInvitations() {
  return useQuery({
    queryKey: invitationKeys.incoming,
    queryFn: () => invitationsService.listIncoming(),
    refetchInterval: 60_000,
  });
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      invitationsService.accept(invitationId),
    onSuccess: (accepted) => {
      queryClient.invalidateQueries({ queryKey: invitationKeys.incoming });
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      queryClient.invalidateQueries({
        queryKey: invitationKeys.members(accepted.familyId),
      });
      toast.success(`Joined "${accepted.familyName}"`, {
        description: `You now have ${accepted.role} access.`,
      });
    },
    onError: (error: Error) => {
      toast.error("Could not accept invitation", {
        description: error.message,
      });
    },
  });
}

export function useDeclineInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) =>
      invitationsService.decline(invitationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invitationKeys.incoming });
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success("Invitation declined");
    },
    onError: (error: Error) => {
      toast.error("Could not decline invitation", {
        description: error.message,
      });
    },
  });
}

export function useRemoveMember(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: string) =>
      invitationsService.removeMember(familyId, membershipId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: invitationKeys.members(familyId),
      });
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success("Member access removed");
    },
    onError: (error: Error) => {
      toast.error("Could not remove member access", {
        description: error.message,
      });
    },
  });
}

export function useFamilyMembers(familyId: string | undefined) {
  return useQuery({
    queryKey: invitationKeys.members(familyId ?? ""),
    queryFn: () => invitationsService.listMembers(familyId as string),
    enabled: Boolean(familyId),
  });
}

export function useUpdateMemberRole(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      membershipId,
      role,
      notifyByEmail = true,
    }: {
      membershipId: string;
      role: Exclude<FamilyRole, "owner">;
      notifyByEmail?: boolean;
    }) =>
      invitationsService.updateMemberRole(
        familyId,
        membershipId,
        role,
        notifyByEmail
      ),
    onSuccess: (updated, variables) => {
      queryClient.invalidateQueries({
        queryKey: invitationKeys.members(familyId),
      });
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`Updated ${updated.fullName}'s role to ${updated.role}`, {
        description:
          variables.notifyByEmail !== false
            ? "Email notification queued for this member."
            : "Updated silently without sending an email.",
      });
    },
    onError: (error: Error) => {
      toast.error("Could not update role", { description: error.message });
    },
  });
}

export function useInvitations() {
  return useQuery({
    queryKey: invitationKeys.all,
    queryFn: () => invitationsService.list(),
  });
}

export function useSendInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateInvitationPayload) =>
      invitationsService.send(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`Invitation sent to ${created.email}`, {
        description: `Role: ${created.role} in ${created.familyName}`,
      });
    },
    onError: (error: Error) => {
      toast.error("Could not send invitation", { description: error.message });
    },
  });
}

export function useResendInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invitationsService.resend(id),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      toast.success(`Invitation resent to ${updated.email}`);
    },
    onError: (error: Error) => {
      toast.error("Could not resend invitation", { description: error.message });
    },
  });
}

export function useCancelInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => invitationsService.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: invitationKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success("Invitation cancelled");
    },
    onError: (error: Error) => {
      toast.error("Could not cancel invitation", { description: error.message });
    },
  });
}
