import type {
  ActivityItem,
  CreateFamilyPayload,
  FamilyTree,
  UpdateFamilyPayload,
} from "@/types";
import { apiClient, USE_MOCK_API } from "./api-client";
import { CURRENT_USER, INITIAL_ACTIVITY, INITIAL_FAMILIES } from "./mock-data";
import { restoreSession } from "./auth.service";
import { getInitials } from "@/lib/formatters";

function getActorName(): string {
  return restoreSession()?.user.fullName ?? CURRENT_USER.fullName;
}

// In-memory mock store persisted to localStorage so edits survive refreshes during dev.
const STORAGE_KEY_FAMILIES = "familyroots_mock_families_v1";
const STORAGE_KEY_ACTIVITY = "familyroots_mock_activity_v1";

function delay(ms = 220): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function loadMockFamilies(): FamilyTree[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FAMILIES);
    if (!raw) return [...INITIAL_FAMILIES];
    const parsed = JSON.parse(raw) as FamilyTree[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_FAMILIES];
  } catch {
    return [...INITIAL_FAMILIES];
  }
}

function saveMockFamilies(families: FamilyTree[]): void {
  localStorage.setItem(STORAGE_KEY_FAMILIES, JSON.stringify(families));
}

export function loadMockActivity(): ActivityItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACTIVITY);
    if (!raw) return [...INITIAL_ACTIVITY];
    const parsed = JSON.parse(raw) as ActivityItem[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_ACTIVITY];
  } catch {
    return [...INITIAL_ACTIVITY];
  }
}

function appendMockActivity(item: Omit<ActivityItem, "id" | "timestamp">): void {
  const existing = loadMockActivity();
  const next: ActivityItem = {
    ...item,
    id: `act-${Date.now()}`,
    timestamp: new Date().toISOString(),
  };
  localStorage.setItem(
    STORAGE_KEY_ACTIVITY,
    JSON.stringify([next, ...existing].slice(0, 20))
  );
}

/**
 * Families service layer.
 * Expected FastAPI endpoints:
 *   GET    /families
 *   POST   /families
 *   GET    /families/{id}
 *   PUT    /families/{id}
 *   DELETE /families/{id}
 */
export const familiesService = {
  async list(): Promise<FamilyTree[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<FamilyTree[]>("/families");
      return data;
    }

    await delay(260);
    return loadMockFamilies().sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  },

  async getById(id: string): Promise<FamilyTree> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<FamilyTree>(`/families/${id}`);
      return data;
    }

    await delay(180);
    const family = loadMockFamilies().find((f) => f.id === id);
    if (!family) {
      throw new Error("Family tree not found.");
    }
    return family;
  },

  async create(payload: CreateFamilyPayload): Promise<FamilyTree> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<FamilyTree>("/families", payload);
      return data;
    }

    await delay(320);
    const families = loadMockFamilies();
    const now = new Date().toISOString();
    const created: FamilyTree = {
      id: `fam-${Date.now()}`,
      name: payload.name.trim(),
      description: payload.description.trim(),
      originLocation: payload.originLocation?.trim() || undefined,
      accentTone: payload.accentTone ?? "forest",
      memberCount: 1,
      generationCount: 1,
      role: "owner",
      createdAt: now,
      updatedAt: now,
    };

    saveMockFamilies([created, ...families]);
    appendMockActivity({
      familyId: created.id,
      familyName: created.name,
      actorName: getActorName(),
      actorInitials: getInitials(getActorName()),
      action: "created family tree",
      target: created.name,
      category: "tree",
    });

    return created;
  },

  async update(id: string, payload: UpdateFamilyPayload): Promise<FamilyTree> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.put<FamilyTree>(
        `/families/${id}`,
        payload
      );
      return data;
    }

    await delay(280);
    const families = loadMockFamilies();
    const idx = families.findIndex((f) => f.id === id);
    if (idx === -1) {
      throw new Error("Family tree not found.");
    }

    const updated: FamilyTree = {
      ...families[idx],
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(payload.description !== undefined
        ? { description: payload.description.trim() }
        : {}),
      ...(payload.originLocation !== undefined
        ? { originLocation: payload.originLocation.trim() || undefined }
        : {}),
      ...(payload.accentTone !== undefined
        ? { accentTone: payload.accentTone }
        : {}),
      updatedAt: new Date().toISOString(),
    };

    const next = [...families];
    next[idx] = updated;
    saveMockFamilies(next);
    appendMockActivity({
      familyId: updated.id,
      familyName: updated.name,
      actorName: getActorName(),
      actorInitials: getInitials(getActorName()),
      action: "updated workspace details for",
      target: updated.name,
      category: "tree",
    });

    return updated;
  },

  async remove(id: string): Promise<void> {
    if (!USE_MOCK_API) {
      await apiClient.delete(`/families/${id}`);
      return;
    }

    await delay(260);
    const families = loadMockFamilies();
    const target = families.find((f) => f.id === id);
    if (!target) {
      throw new Error("Family tree not found.");
    }

    saveMockFamilies(families.filter((f) => f.id !== id));
    appendMockActivity({
      familyId: target.id,
      familyName: target.name,
      actorName: getActorName(),
      actorInitials: getInitials(getActorName()),
      action: "deleted family tree",
      target: target.name,
      category: "tree",
    });
  },
};
