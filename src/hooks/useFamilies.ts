import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { familiesService } from "@/services/families.service";
import type { CreateFamilyPayload, UpdateFamilyPayload } from "@/types";

export const familyKeys = {
  all: ["families"] as const,
  detail: (id: string) => ["families", id] as const,
  dashboard: ["dashboard", "summary"] as const,
};

export function useFamilies() {
  return useQuery({
    queryKey: familyKeys.all,
    queryFn: () => familiesService.list(),
  });
}

export function useFamily(id: string | undefined) {
  return useQuery({
    queryKey: familyKeys.detail(id ?? ""),
    queryFn: () => familiesService.getById(id as string),
    enabled: Boolean(id),
  });
}

export function useCreateFamily() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateFamilyPayload) => familiesService.create(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`"${created.name}" created`, {
        description: "Your new family workspace is ready.",
      });
    },
    onError: (error: Error) => {
      toast.error("Could not create family tree", {
        description: error.message,
      });
    },
  });
}

export function useUpdateFamily() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateFamilyPayload;
    }) => familiesService.update(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.detail(updated.id) });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success(`"${updated.name}" updated`, {
        description: "Family details have been saved.",
      });
    },
    onError: (error: Error) => {
      toast.error("Could not update family tree", {
        description: error.message,
      });
    },
  });
}

export function useDeleteFamily() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => familiesService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: familyKeys.all });
      queryClient.invalidateQueries({ queryKey: familyKeys.dashboard });
      toast.success("Family tree deleted", {
        description: "The workspace has been removed.",
      });
    },
    onError: (error: Error) => {
      toast.error("Could not delete family tree", {
        description: error.message,
      });
    },
  });
}
