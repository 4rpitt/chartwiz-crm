import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Lead, Paginated, Activity } from "@/types";

export interface LeadFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  stage?: string;
  status?: string;
  priority?: string;
  counselorId?: string;
  campaignId?: string;
  sourceId?: string;
  courseId?: string;
  city?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

function clean(filters: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(filters)) {
    if (v !== undefined && v !== null && v !== "" && v !== "ALL") out[k] = String(v);
  }
  return out;
}

export function useLeads(filters: LeadFilters) {
  return useQuery({
    queryKey: ["leads", filters],
    queryFn: async () => (await api.get<Paginated<Lead>>("/leads", { params: clean(filters as Record<string, unknown>) })).data,
    placeholderData: keepPreviousData,
  });
}

export function useKanban(filters: Omit<LeadFilters, "page" | "pageSize">) {
  return useQuery({
    queryKey: ["leads-kanban", filters],
    queryFn: async () =>
      (await api.get<{ columns: { stage: string; leads: Lead[] }[] }>("/leads/kanban", { params: clean(filters as Record<string, unknown>) })).data,
  });
}

export function useLead(id?: string) {
  return useQuery({
    queryKey: ["lead", id],
    queryFn: async () => (await api.get<Lead>(`/leads/${id}`)).data,
    enabled: !!id,
  });
}

export function useLeadTimeline(id?: string) {
  return useQuery({
    queryKey: ["lead-timeline", id],
    queryFn: async () => (await api.get<Activity[]>(`/leads/${id}/timeline`)).data,
    enabled: !!id,
  });
}

function invalidateLeads(qc: ReturnType<typeof useQueryClient>, id?: string) {
  qc.invalidateQueries({ queryKey: ["leads"] });
  qc.invalidateQueries({ queryKey: ["leads-kanban"] });
  qc.invalidateQueries({ queryKey: ["dashboard"] });
  if (id) {
    qc.invalidateQueries({ queryKey: ["lead", id] });
    qc.invalidateQueries({ queryKey: ["lead-timeline", id] });
  }
}

export function useCreateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Lead>) => (await api.post<Lead>("/leads", data)).data,
    onSuccess: () => invalidateLeads(qc),
  });
}

export function useUpdateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Lead> }) => (await api.patch<Lead>(`/leads/${id}`, data)).data,
    onSuccess: (_d, v) => invalidateLeads(qc, v.id),
  });
}

export function useChangeStage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: string }) => (await api.patch<Lead>(`/leads/${id}/stage`, { stage })).data,
    onSuccess: (_d, v) => invalidateLeads(qc, v.id),
  });
}

export function useAssignLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, assignedToId }: { id: string; assignedToId: string | null }) =>
      (await api.patch<Lead>(`/leads/${id}/assign`, { assignedToId })).data,
    onSuccess: (_d, v) => invalidateLeads(qc, v.id),
  });
}

export function useLogTouch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: "call" | "whatsapp" }) =>
      (await api.post(`/leads/${id}/log-${kind}`)).data,
    onSuccess: (_d, v) => invalidateLeads(qc, v.id),
  });
}

export function useDeleteLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => (await api.delete(`/leads/${id}`)).data,
    onSuccess: () => invalidateLeads(qc),
  });
}
