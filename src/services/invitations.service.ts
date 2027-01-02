import type {
  ActivityItem,
  FamilyMemberAccess,
  FamilyRole,
  Invitation,
} from "@/types";
import { apiClient, USE_MOCK_API } from "./api-client";
import { loadMockActivity, loadMockFamilies } from "./families.service";
import { INITIAL_INVITATIONS } from "./mock-data";
import { restoreSession } from "./auth.service";
import { getInitials } from "@/lib/formatters";

const STORAGE_KEY_INVITATIONS = "familyroots_mock_invitations_v1";
const STORAGE_KEY_ACTIVITY = "familyroots_mock_activity_v1";

function delay(ms = 220): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getActorName(): string {
  return restoreSession()?.user.fullName ?? "Elena Whitaker";
}

function logInvitationActivity(
  familyId: string,
  familyName: string,
  action: string,
  target: string
) {
  const actorName = getActorName();
  const next: ActivityItem = {
    id: `act-${Date.now()}`,
    familyId,
    familyName,
    actorName,
    actorInitials: getInitials(actorName),
    action,
    target,
    timestamp: new Date().toISOString(),
    category: "invitation",
  };
  const existing = loadMockActivity();
  localStorage.setItem(
    STORAGE_KEY_ACTIVITY,
    JSON.stringify([next, ...existing].slice(0, 20))
  );
}

export function loadMockInvitations(): Invitation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_INVITATIONS);
    if (!raw) return [...INITIAL_INVITATIONS];
    const parsed = JSON.parse(raw) as Invitation[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_INVITATIONS];
  } catch {
    return [...INITIAL_INVITATIONS];
  }
}

function saveMockInvitations(items: Invitation[]): void {
  localStorage.setItem(STORAGE_KEY_INVITATIONS, JSON.stringify(items));
}

export interface CreateInvitationPayload {
  familyId: string;
  email: string;
  role: Exclude<FamilyRole, "owner">;
}

export interface InvitationInfo extends Invitation {
  accountExists: boolean;
}

/**
 * Invitations service layer.
 * Expected FastAPI endpoints:
 *   GET    /invitations
 *   GET    /invitations/{id}/info
 *   POST   /families/{familyId}/invitations
 *   POST   /invitations/{id}/accept
 *   POST   /invitations/{id}/resend
 *   DELETE /invitations/{id}
 */
export const invitationsService = {
  async listIncoming(): Promise<Invitation[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<Invitation[]>(
        "/invitations/incoming"
      );
      return data;
    }

    await delay(160);
    const email = restoreSession()?.user.email.trim().toLowerCase();
    if (!email) return [];
    return loadMockInvitations().filter(
      (inv) => inv.status === "pending" && inv.email.toLowerCase() === email
    );
  },

  async decline(invitationId: string): Promise<Invitation> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<Invitation>(
        `/invitations/${invitationId}/decline`
      );
      return data;
    }

    await delay(180);
    const items = loadMockInvitations();
    const idx = items.findIndex((i) => i.id === invitationId);
    if (idx === -1) throw new Error("Invitation not found.");
    const updated: Invitation = { ...items[idx], status: "declined" };
    const next = [...items];
    next[idx] = updated;
    saveMockInvitations(next);
    return updated;
  },

  async removeMember(familyId: string, membershipId: string): Promise<void> {
    if (!USE_MOCK_API) {
      await apiClient.delete(
        `/families/${familyId}/members/${membershipId}`
      );
      return;
    }

    await delay(180);
    const invId = membershipId.replace(/^mem-/, "");
    saveMockInvitations(loadMockInvitations().filter((i) => i.id !== invId));
  },

  async getInfo(invitationId: string): Promise<InvitationInfo> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<InvitationInfo>(
        `/invitations/${invitationId}/info`
      );
      return data;
    }

    await delay(180);
    const inv = loadMockInvitations().find((i) => i.id === invitationId);
    if (!inv) {
      throw new Error("Invitation not found or has been cancelled.");
    }
    return { ...inv, accountExists: false };
  },

  async accept(invitationId: string): Promise<Invitation> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<Invitation>(
        `/invitations/${invitationId}/accept`
      );
      return data;
    }

    await delay(220);
    const items = loadMockInvitations();
    const idx = items.findIndex((i) => i.id === invitationId);
    if (idx === -1) {
      throw new Error("Invitation not found.");
    }
    const updated: Invitation = { ...items[idx], status: "accepted" };
    const next = [...items];
    next[idx] = updated;
    saveMockInvitations(next);
    return updated;
  },
  async list(): Promise<Invitation[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<Invitation[]>("/invitations");
      return data;
    }
    await delay(200);
    return loadMockInvitations().sort(
      (a, b) => new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()
    );
  },

  async send(payload: CreateInvitationPayload): Promise<Invitation> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<Invitation>(
        `/families/${payload.familyId}/invitations`,
        { email: payload.email.trim().toLowerCase(), role: payload.role }
      );
      return data;
    }

    await delay(260);
    const email = payload.email.trim().toLowerCase();
    const currentEmail = restoreSession()?.user.email.trim().toLowerCase();
    if (currentEmail && email === currentEmail) {
      throw new Error("You cannot invite yourself to a family tree.");
    }
    const families = loadMockFamilies();
    const family = families.find((f) => f.id === payload.familyId);
    if (!family) {
      throw new Error("Selected family tree was not found.");
    }

    const existing = loadMockInvitations();
    const alreadyMember = existing.some(
      (inv) =>
        inv.familyId === payload.familyId &&
        inv.email.toLowerCase() === email &&
        inv.status === "accepted"
    );
    if (alreadyMember) {
      throw new Error("This user is already a member of this family tree.");
    }
    const duplicate = existing.some(
      (inv) =>
        inv.familyId === payload.familyId &&
        inv.email.toLowerCase() === email &&
        inv.status === "pending"
    );
    if (duplicate) {
      throw new Error("A pending invitation already exists for this email in the selected tree.");
    }

    const created: Invitation = {
      id: `inv-${Date.now()}`,
      familyId: family.id,
      familyName: family.name,
      email,
      role: payload.role,
      status: "pending",
      invitedBy: getActorName(),
      sentAt: new Date().toISOString(),
    };

    saveMockInvitations([created, ...existing]);
    logInvitationActivity(
      family.id,
      family.name,
      `sent ${payload.role} invitation to`,
      email
    );
    return created;
  },

  async resend(invitationId: string): Promise<Invitation> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<Invitation>(
        `/invitations/${invitationId}/resend`
      );
      return data;
    }

    await delay(220);
    const items = loadMockInvitations();
    const idx = items.findIndex((i) => i.id === invitationId);
    if (idx === -1) {
      throw new Error("Invitation not found.");
    }

    const updated: Invitation = {
      ...items[idx],
      sentAt: new Date().toISOString(),
    };
    const next = [...items];
    next[idx] = updated;
    saveMockInvitations(next);
    return updated;
  },

  async cancel(invitationId: string): Promise<void> {
    if (!USE_MOCK_API) {
      await apiClient.delete(`/invitations/${invitationId}`);
      return;
    }

    await delay(200);
    const items = loadMockInvitations();
    const target = items.find((i) => i.id === invitationId);
    if (!target) {
      throw new Error("Invitation not found.");
    }
    saveMockInvitations(items.filter((i) => i.id !== invitationId));
    logInvitationActivity(
      target.familyId,
      target.familyName,
      "cancelled invitation for",
      target.email
    );
  },

  async listMembers(familyId: string): Promise<FamilyMemberAccess[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<FamilyMemberAccess[]>(
        `/families/${familyId}/members`
      );
      return data;
    }

    await delay(180);
    const family = loadMockFamilies().find((f) => f.id === familyId);
    const sessionUser = restoreSession()?.user;
    const ownerEntry: FamilyMemberAccess = {
      membershipId: `mem-owner-${familyId}`,
      userId: sessionUser?.id ?? "user-1",
      familyId,
      familyName: family?.name ?? "Family Tree",
      fullName: sessionUser?.fullName ?? "Elena Whitaker",
      email: sessionUser?.email ?? "elena.whitaker@example.com",
      avatarUrl: sessionUser?.avatarUrl,
      role: family?.role ?? "owner",
    };

    const accepted = loadMockInvitations()
      .filter((inv) => inv.familyId === familyId && inv.status === "accepted")
      .map<FamilyMemberAccess>((inv) => ({
        membershipId: `mem-${inv.id}`,
        userId: `u-${inv.id}`,
        familyId: inv.familyId,
        familyName: inv.familyName,
        fullName: inv.email.split("@")[0],
        email: inv.email,
        role: inv.role,
      }));

    return [ownerEntry, ...accepted];
  },

  async updateMemberRole(
    familyId: string,
    membershipId: string,
    role: Exclude<FamilyRole, "owner">,
    notifyByEmail = true
  ): Promise<FamilyMemberAccess> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.put<FamilyMemberAccess>(
        `/families/${familyId}/members/${membershipId}/role`,
        { role, notifyByEmail }
      );
      return data;
    }

    await delay(200);
    const invId = membershipId.replace(/^mem-/, "");
    const items = loadMockInvitations();
    const idx = items.findIndex((i) => i.id === invId);
    if (idx !== -1) {
      items[idx] = { ...items[idx], role };
      saveMockInvitations(items);
    }
    const members = await invitationsService.listMembers(familyId);
    const found = members.find((m) => m.membershipId === membershipId);
    if (!found) {
      throw new Error("Member access record not found.");
    }
    return found;
  },
};
