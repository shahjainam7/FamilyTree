import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { personsService } from "@/services/persons.service";
import type {
  CreateEventPayload,
  CreatePersonPayload,
  CreateRelationshipPayload,
  UpdatePersonPayload,
} from "@/types";
import { familyKeys } from "./useFamilies";

export const personKeys = {
  byFamily: (familyId: string) => ["families", familyId, "persons"] as const,
  detail: (personId: string) => ["persons", personId] as const,
  relationships: (familyId: string) =>
    ["families", familyId, "relationships"] as const,
  events: (familyId: string) => ["families", familyId, "events"] as const,
};

export function useFamilyPersons(familyId: string | undefined) {
  return useQuery({
    queryKey: personKeys.byFamily(familyId ?? ""),
    queryFn: () => personsService.listByFamily(familyId as string),
    enabled: Boolean(familyId),
  });
}

export function usePerson(personId: string | undefined) {
  return useQuery({
    queryKey: personKeys.detail(personId ?? ""),
    queryFn: () => personsService.getById(personId as string),
    enabled: Boolean(personId),
  });
}

export function useFamilyRelationships(familyId: string | undefined) {
  return useQuery({
    queryKey: personKeys.relationships(familyId ?? ""),
    queryFn: () => personsService.listRelationships(familyId as string),
    enabled: Boolean(familyId),
  });
}

export function useFamilyEvents(familyId: string | undefined) {
  return useQuery({
    queryKey: personKeys.events(familyId ?? ""),
    queryFn: () => personsService.listEvents(familyId as string),
    enabled: Boolean(familyId),
  });
}

export function useCreatePerson(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePersonPayload) =>
      personsService.create(familyId, payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.detail(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`${created.fullName} added to the family`);
    },
    onError: (error: Error) => {
      toast.error("Could not add family member", {
        description: error.message,
      });
    },
  });
}

export function useUpdatePerson(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      personId,
      payload,
    }: {
      personId: string;
      payload: UpdatePersonPayload;
    }) => personsService.update(personId, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) });
      queryClient.invalidateQueries({
        queryKey: personKeys.detail(updated.id),
      });
      queryClient.invalidateQueries({ queryKey: familyKeys.detail(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`${updated.fullName} updated`);
    },
    onError: (error: Error) => {
      toast.error("Could not update profile", { description: error.message });
    },
  });
}

export function useDeletePerson(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (personId: string) => personsService.remove(personId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) });
      queryClient.invalidateQueries({
        queryKey: personKeys.relationships(familyId),
      });
      queryClient.invalidateQueries({ queryKey: familyKeys.detail(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success("Family member removed");
    },
    onError: (error: Error) => {
      toast.error("Could not remove member", { description: error.message });
    },
  });
}

export function useUploadPersonPhoto(personId: string, familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, caption }: { file: File; caption: string }) =>
      personsService.uploadPhoto(personId, file, caption),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personKeys.detail(personId) });
      queryClient.invalidateQueries({ queryKey: personKeys.byFamily(familyId) });
      toast.success("Photo added to gallery");
    },
    onError: (error: Error) => {
      toast.error("Upload failed", { description: error.message });
    },
  });
}

export function useAddRelationship(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRelationshipPayload) =>
      personsService.addRelationship(familyId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: personKeys.relationships(familyId),
      });
      toast.success("Relationship added");
    },
    onError: (error: Error) => {
      toast.error("Could not add relationship", { description: error.message });
    },
  });
}

export function useRemoveRelationship(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (relationshipId: string) =>
      personsService.removeRelationship(relationshipId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: personKeys.relationships(familyId),
      });
      toast.success("Relationship removed");
    },
    onError: (error: Error) => {
      toast.error("Could not remove relationship", {
        description: error.message,
      });
    },
  });
}

export function useCreateFamilyEvent(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEventPayload) =>
      personsService.createEvent(familyId, payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: personKeys.events(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`Event "${created.title}" added`);
    },
    onError: (error: Error) => {
      toast.error("Could not add event", { description: error.message });
    },
  });
}

export function useUpdateFamilyEvent(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      payload,
    }: {
      eventId: string;
      payload: Partial<CreateEventPayload>;
    }) => personsService.updateEvent(eventId, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: personKeys.events(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`Event "${updated.title}" updated`);
    },
    onError: (error: Error) => {
      toast.error("Could not update event", { description: error.message });
    },
  });
}

export function useDeleteFamilyEvent(familyId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => personsService.deleteEvent(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: personKeys.events(familyId) });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success("Event removed from timeline");
    },
    onError: (error: Error) => {
      toast.error("Could not delete event", { description: error.message });
    },
  });
}
