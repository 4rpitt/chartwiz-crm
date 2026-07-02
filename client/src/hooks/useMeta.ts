import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Course, LeadSource, Campaign, User, Tag } from "@/types";

export function useCourses() {
  return useQuery({
    queryKey: ["courses"],
    queryFn: async () => (await api.get<Course[]>("/courses")).data,
  });
}

export function useSources() {
  return useQuery({
    queryKey: ["sources"],
    queryFn: async () => (await api.get<LeadSource[]>("/sources")).data,
  });
}

export function useCampaigns() {
  return useQuery({
    queryKey: ["campaigns"],
    queryFn: async () => (await api.get<Campaign[]>("/campaigns")).data,
  });
}

export function useUserOptions() {
  return useQuery({
    queryKey: ["user-options"],
    queryFn: async () => (await api.get<User[]>("/users/options")).data,
  });
}

export function useCounselors() {
  return useQuery({
    queryKey: ["counselors"],
    queryFn: async () => (await api.get<User[]>("/users")).data,
  });
}

export function useTags() {
  return useQuery({
    queryKey: ["tags"],
    queryFn: async () => (await api.get<Tag[]>("/tags")).data,
  });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () => (await api.get<Record<string, unknown>>("/settings")).data,
  });
}

export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Record<string, unknown>) => (await api.put("/settings", values)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
  });
}

/** Generic admin CRUD for courses/sources/campaigns. */
export function useCrud(resource: string, invalidate: string[]) {
  const qc = useQueryClient();
  const inv = () => invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  return {
    create: useMutation({ mutationFn: async (d: unknown) => (await api.post(`/${resource}`, d)).data, onSuccess: inv }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: unknown }) => (await api.patch(`/${resource}/${id}`, data)).data,
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/${resource}/${id}`)).data, onSuccess: inv }),
  };
}
