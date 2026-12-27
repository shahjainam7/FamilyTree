import type {
  ActivityItem,
  CreateEventPayload,
  CreatePersonPayload,
  CreateRelationshipPayload,
  FamilyEvent,
  FamilyTree,
  Person,
  PersonPhoto,
  Relationship,
  UpdatePersonPayload,
} from "@/types";
import { apiClient, USE_MOCK_API } from "./api-client";
import { loadMockActivity, loadMockFamilies } from "./families.service";
import {
  INITIAL_EVENTS,
  INITIAL_PERSONS,
  INITIAL_RELATIONSHIPS,
} from "./mock-data";
import { restoreSession } from "./auth.service";
import { comparePersonsByAge, getInitials } from "@/lib/formatters";

const STORAGE_KEY_PERSONS = "familyroots_mock_persons_v1";
const STORAGE_KEY_RELATIONSHIPS = "familyroots_mock_relationships_v1";
const STORAGE_KEY_EVENTS = "familyroots_mock_events_v1";
const STORAGE_KEY_FAMILIES = "familyroots_mock_families_v1";
const STORAGE_KEY_ACTIVITY = "familyroots_mock_activity_v1";

function delay(ms = 200): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getActorName(): string {
  return restoreSession()?.user.fullName ?? "Elena Whitaker";
}

function logActivity(
  familyId: string,
  action: string,
  target: string,
  category: ActivityItem["category"]
) {
  const families = loadMockFamilies();
  const familyName =
    families.find((f) => f.id === familyId)?.name ?? "Family Tree";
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
    category,
  };
  const existing = loadMockActivity();
  localStorage.setItem(
    STORAGE_KEY_ACTIVITY,
    JSON.stringify([next, ...existing].slice(0, 20))
  );
}

export function loadMockPersons(): Person[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PERSONS);
    if (!raw) return [...INITIAL_PERSONS];
    const parsed = JSON.parse(raw) as Person[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_PERSONS];
  } catch {
    return [...INITIAL_PERSONS];
  }
}

function saveMockPersons(persons: Person[]): void {
  localStorage.setItem(STORAGE_KEY_PERSONS, JSON.stringify(persons));
}

export function loadMockRelationships(): Relationship[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RELATIONSHIPS);
    if (!raw) return [...INITIAL_RELATIONSHIPS];
    const parsed = JSON.parse(raw) as Relationship[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_RELATIONSHIPS];
  } catch {
    return [...INITIAL_RELATIONSHIPS];
  }
}

function saveMockRelationships(relationships: Relationship[]): void {
  localStorage.setItem(
    STORAGE_KEY_RELATIONSHIPS,
    JSON.stringify(relationships)
  );
}

export function loadMockEvents(): FamilyEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EVENTS);
    if (!raw) return [...INITIAL_EVENTS];
    const parsed = JSON.parse(raw) as FamilyEvent[];
    return Array.isArray(parsed) ? parsed : [...INITIAL_EVENTS];
  } catch {
    return [...INITIAL_EVENTS];
  }
}

function saveMockEvents(events: FamilyEvent[]): void {
  localStorage.setItem(STORAGE_KEY_EVENTS, JSON.stringify(events));
}

function syncFamilyMetrics(familyId: string): void {
  const persons = loadMockPersons().filter((p) => p.familyId === familyId);
  const families = loadMockFamilies();
  const idx = families.findIndex((f) => f.id === familyId);
  if (idx === -1) return;

  const maxGen = persons.reduce((max, p) => Math.max(max, p.generation), 0);
  const updated: FamilyTree = {
    ...families[idx],
    memberCount: persons.length,
    generationCount: maxGen || 1,
    updatedAt: new Date().toISOString(),
  };
  const next = [...families];
  next[idx] = updated;
  localStorage.setItem(STORAGE_KEY_FAMILIES, JSON.stringify(next));
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Persons, Relationships, Photos & Events service layer.
 * Expected FastAPI endpoints:
 *   GET    /families/{familyId}/persons
 *   POST   /families/{familyId}/persons
 *   GET    /persons/{personId}
 *   PUT    /persons/{personId}
 *   DELETE /persons/{personId}
 *   GET    /families/{familyId}/relationships
 *   POST   /families/{familyId}/relationships
 *   DELETE /relationships/{relationshipId}
 *   GET    /families/{familyId}/events
 *   POST   /families/{familyId}/events
 */
export const personsService = {
  async listByFamily(familyId: string): Promise<Person[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<Person[]>(
        `/families/${familyId}/persons`
      );
      return data;
    }

    await delay(220);
    return loadMockPersons()
      .filter((p) => p.familyId === familyId)
      .sort((a, b) =>
        a.generation !== b.generation
          ? a.generation - b.generation
          : comparePersonsByAge(a, b)
      );
  },

  async getById(personId: string): Promise<Person> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<Person>(`/persons/${personId}`);
      return data;
    }

    await delay(160);
    const person = loadMockPersons().find((p) => p.id === personId);
    if (!person) {
      throw new Error("Family member not found.");
    }
    return person;
  },

  async create(
    familyId: string,
    payload: CreatePersonPayload
  ): Promise<Person> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<Person>(
        `/families/${familyId}/persons`,
        payload
      );
      return data;
    }

    await delay(280);
    const created: Person = {
      id: `p-${Date.now()}`,
      familyId,
      fullName: payload.fullName.trim(),
      gender: payload.gender,
      birthDate: payload.birthDate || undefined,
      deathDate: payload.deathDate || undefined,
      birthTithi: payload.birthTithi?.trim() || undefined,
      deathTithi: payload.deathTithi?.trim() || undefined,
      isDeceased: Boolean(
        payload.isDeceased || payload.deathDate || payload.deathTithi
      ),
      birthplace: payload.birthplace?.trim() || undefined,
      occupation: payload.occupation?.trim() || undefined,
      biography: payload.biography?.trim() || undefined,
      photoUrl: payload.photoUrl || undefined,
      photos: payload.photoUrl
        ? [
            {
              id: `photo-${Date.now()}`,
              url: payload.photoUrl,
              caption: `${payload.fullName.trim()} portrait`,
              uploadedAt: new Date().toISOString(),
            },
          ]
        : [],
      generation: payload.generation,
      birthOrder: payload.birthOrder,
    };

    const persons = loadMockPersons();
    saveMockPersons([...persons, created]);
    syncFamilyMetrics(familyId);
    logActivity(familyId, "added family member", created.fullName, "member");
    return created;
  },

  async update(
    personId: string,
    payload: UpdatePersonPayload
  ): Promise<Person> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.put<Person>(
        `/persons/${personId}`,
        payload
      );
      return data;
    }

    await delay(240);
    const persons = loadMockPersons();
    const idx = persons.findIndex((p) => p.id === personId);
    if (idx === -1) {
      throw new Error("Family member not found.");
    }

    const existing = persons[idx];
    const updated: Person = {
      ...existing,
      ...(payload.fullName !== undefined
        ? { fullName: payload.fullName.trim() }
        : {}),
      ...(payload.gender !== undefined ? { gender: payload.gender } : {}),
      ...(payload.birthDate !== undefined
        ? { birthDate: payload.birthDate || undefined }
        : {}),
      ...(payload.deathDate !== undefined
        ? {
            deathDate: payload.deathDate || undefined,
            ...(payload.deathDate ? { isDeceased: true } : {}),
          }
        : {}),
      ...(payload.birthTithi !== undefined
        ? { birthTithi: payload.birthTithi.trim() || undefined }
        : {}),
      ...(payload.deathTithi !== undefined
        ? {
            deathTithi: payload.deathTithi.trim() || undefined,
            ...(payload.deathTithi.trim() ? { isDeceased: true } : {}),
          }
        : {}),
      ...(payload.isDeceased !== undefined
        ? {
            isDeceased: payload.isDeceased,
            ...(!payload.isDeceased
              ? { deathDate: undefined, deathTithi: undefined }
              : {}),
          }
        : {}),
      ...(payload.birthplace !== undefined
        ? { birthplace: payload.birthplace.trim() || undefined }
        : {}),
      ...(payload.occupation !== undefined
        ? { occupation: payload.occupation.trim() || undefined }
        : {}),
      ...(payload.biography !== undefined
        ? { biography: payload.biography.trim() || undefined }
        : {}),
      ...(payload.photoUrl !== undefined
        ? { photoUrl: payload.photoUrl || undefined }
        : {}),
      ...(payload.generation !== undefined
        ? { generation: payload.generation }
        : {}),
      ...(payload.birthOrder !== undefined
        ? { birthOrder: payload.birthOrder }
        : {}),
    };

    const next = [...persons];
    next[idx] = updated;
    saveMockPersons(next);
    syncFamilyMetrics(updated.familyId);
    logActivity(
      updated.familyId,
      "updated profile of",
      updated.fullName,
      "member"
    );
    return updated;
  },

  async remove(personId: string): Promise<{ familyId: string }> {
    if (!USE_MOCK_API) {
      const target = await personsService.getById(personId);
      await apiClient.delete(`/persons/${personId}`);
      return { familyId: target.familyId };
    }

    await delay(240);
    const persons = loadMockPersons();
    const target = persons.find((p) => p.id === personId);
    if (!target) {
      throw new Error("Family member not found.");
    }

    saveMockPersons(persons.filter((p) => p.id !== personId));
    saveMockRelationships(
      loadMockRelationships().filter(
        (r) => r.sourcePersonId !== personId && r.targetPersonId !== personId
      )
    );
    saveMockEvents(
      loadMockEvents().map((ev) => ({
        ...ev,
        relatedPersonIds: ev.relatedPersonIds.filter((id) => id !== personId),
      }))
    );
    syncFamilyMetrics(target.familyId);
    logActivity(target.familyId, "removed member", target.fullName, "member");
    return { familyId: target.familyId };
  },

  async uploadPhoto(
    personId: string,
    file: File,
    caption: string
  ): Promise<PersonPhoto> {
    if (!USE_MOCK_API) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("caption", caption);
      const { data } = await apiClient.post<PersonPhoto>(
        `/persons/${personId}/photos`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      return data;
    }

    await delay(280);
    const url = await fileToDataUrl(file);
    const photo: PersonPhoto = {
      id: `photo-${Date.now()}`,
      url,
      caption: caption.trim() || file.name.replace(/\.[^.]+$/, ""),
      uploadedAt: new Date().toISOString(),
    };

    const persons = loadMockPersons();
    const idx = persons.findIndex((p) => p.id === personId);
    if (idx === -1) throw new Error("Family member not found.");

    const existing = persons[idx];
    const next = [...persons];
    next[idx] = {
      ...existing,
      photoUrl: existing.photoUrl ?? photo.url,
      photos: [photo, ...(existing.photos ?? [])],
    };
    saveMockPersons(next);
    logActivity(existing.familyId, "uploaded a photo for", existing.fullName, "member");
    return photo;
  },

  async listRelationships(familyId: string): Promise<Relationship[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<Relationship[]>(
        `/families/${familyId}/relationships`
      );
      return data;
    }

    await delay(180);
    return loadMockRelationships().filter((r) => r.familyId === familyId);
  },

  async addRelationship(
    familyId: string,
    payload: CreateRelationshipPayload
  ): Promise<Relationship> {
    if (payload.sourcePersonId === payload.targetPersonId) {
      throw new Error("A person cannot be linked to themselves.");
    }

    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<Relationship>(
        `/families/${familyId}/relationships`,
        payload
      );
      return data;
    }

    await delay(220);
    const existing = loadMockRelationships();
    const duplicate = existing.some(
      (r) =>
        r.familyId === familyId &&
        r.type === payload.type &&
        ((r.sourcePersonId === payload.sourcePersonId &&
          r.targetPersonId === payload.targetPersonId) ||
          ((payload.type === "spouse" || payload.type === "former_spouse") &&
            r.sourcePersonId === payload.targetPersonId &&
            r.targetPersonId === payload.sourcePersonId))
    );
    if (duplicate) {
      throw new Error("This relationship already exists.");
    }

    const created: Relationship = {
      id: `r-${Date.now()}`,
      familyId,
      ...payload,
    };
    saveMockRelationships([...existing, created]);
    return created;
  },

  async removeRelationship(relationshipId: string): Promise<void> {
    if (!USE_MOCK_API) {
      await apiClient.delete(`/relationships/${relationshipId}`);
      return;
    }
    await delay(180);
    saveMockRelationships(
      loadMockRelationships().filter((r) => r.id !== relationshipId)
    );
  },

  async listEvents(familyId: string): Promise<FamilyEvent[]> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.get<FamilyEvent[]>(
        `/families/${familyId}/events`
      );
      return data;
    }
    await delay(160);
    return loadMockEvents()
      .filter((ev) => ev.familyId === familyId)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  },

  async createEvent(
    familyId: string,
    payload: CreateEventPayload
  ): Promise<FamilyEvent> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.post<FamilyEvent>(
        `/families/${familyId}/events`,
        payload
      );
      return data;
    }
    await delay(220);
    const created: FamilyEvent = {
      id: `ev-${Date.now()}`,
      familyId,
      title: payload.title.trim(),
      type: payload.type,
      date: payload.date,
      description: payload.description?.trim() || undefined,
      relatedPersonIds: payload.relatedPersonIds,
    };
    saveMockEvents([created, ...loadMockEvents()]);
    logActivity(familyId, "recorded event", created.title, "event");
    return created;
  },

  async updateEvent(
    eventId: string,
    payload: Partial<CreateEventPayload>
  ): Promise<FamilyEvent> {
    if (!USE_MOCK_API) {
      const { data } = await apiClient.put<FamilyEvent>(
        `/events/${eventId}`,
        payload
      );
      return data;
    }
    await delay(220);
    const events = loadMockEvents();
    const idx = events.findIndex((ev) => ev.id === eventId);
    if (idx === -1) throw new Error("Event not found.");

    const existing = events[idx];
    const updated: FamilyEvent = {
      ...existing,
      ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
      ...(payload.type !== undefined ? { type: payload.type } : {}),
      ...(payload.date !== undefined ? { date: payload.date } : {}),
      ...(payload.description !== undefined
        ? { description: payload.description.trim() || undefined }
        : {}),
      ...(payload.relatedPersonIds !== undefined
        ? { relatedPersonIds: payload.relatedPersonIds }
        : {}),
    };
    const next = [...events];
    next[idx] = updated;
    saveMockEvents(next);
    logActivity(updated.familyId, "updated event", updated.title, "event");
    return updated;
  },

  async deleteEvent(eventId: string): Promise<void> {
    if (!USE_MOCK_API) {
      await apiClient.delete(`/events/${eventId}`);
      return;
    }
    await delay(200);
    const events = loadMockEvents();
    const target = events.find((ev) => ev.id === eventId);
    if (!target) throw new Error("Event not found.");
    saveMockEvents(events.filter((ev) => ev.id !== eventId));
    logActivity(target.familyId, "removed event", target.title, "event");
  },
};
