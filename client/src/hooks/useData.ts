import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { FollowUp, Task, Note, Student, Payment, Paginated } from "@/types";

// ── Audit log (admin) ─────────────────────────────────────────────────────────
export interface AuditEntry {
  id: string;
  userId: string | null;
  userName: string;
  userRole: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  label: string | null;
  meta: Record<string, unknown> | null;
  createdAt: string;
  user?: { id: string; name: string; avatarColor: string; role: string } | null;
}

export function useAudit(params: Record<string, unknown>) {
  return useQuery({
    queryKey: ["audit", params],
    queryFn: async () => (await api.get<Paginated<AuditEntry>>("/audit", { params })).data,
    placeholderData: keepPreviousData,
  });
}

// ── Dashboard ────────────────────────────────────────────────────────────────
export interface DashboardKpis {
  leadsToday: number;
  leadsWeek: number;
  leadsMonth: number;
  totalLeads: number;
  newLeads: number;
  lostLeads: number;
  admissionsToday: number;
  admissionsMonth: number;
  totalAdmissions: number;
  totalRevenue: number;
  pendingRevenue: number;
  followUpsToday: number;
  overdueFollowUps: number;
  missedCalls: number;
  conversionRate: number;
  avgConversionDays: number;
  bestCampaign: { name: string; admissions: number } | null;
  bestCounselor: { name: string; admissions: number } | null;
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => (await api.get<{ kpis: DashboardKpis }>("/dashboard")).data.kpis,
  });
}

export function useDashboardCharts() {
  return useQuery({
    queryKey: ["dashboard-charts"],
    queryFn: async () => (await api.get("/dashboard/charts")).data as DashboardCharts,
  });
}

export interface DashboardCharts {
  leadTrend: { label: string; leads: number }[];
  admissionsTrend: { label: string; admissions: number; revenue: number }[];
  revenueTrend: { label: string; revenue: number }[];
  funnel: { stage: string; count: number }[];
  sourceDistribution: { name: string; color: string; value: number }[];
  coursePopularity: { name: string; color: string; value: number }[];
  campaignPerformance: { name: string; leads: number; admissions: number; revenue: number }[];
  counselorPerformance: { name: string; assigned: number; converted: number; conversion: number }[];
}

// ── Follow-ups ───────────────────────────────────────────────────────────────
export function useFollowUps(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["follow-ups", params],
    queryFn: async () => (await api.get<Paginated<FollowUp>>("/follow-ups", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export function useFollowUpMutations() {
  const qc = useQueryClient();
  const inv = () => {
    qc.invalidateQueries({ queryKey: ["follow-ups"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
    qc.invalidateQueries({ queryKey: ["lead"] });
    qc.invalidateQueries({ queryKey: ["lead-timeline"] });
  };
  return {
    create: useMutation({ mutationFn: async (d: Partial<FollowUp>) => (await api.post("/follow-ups", d)).data, onSuccess: inv }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: Partial<FollowUp> }) => (await api.patch(`/follow-ups/${id}`, data)).data,
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/follow-ups/${id}`)).data, onSuccess: inv }),
  };
}

// ── Tasks ────────────────────────────────────────────────────────────────────
export function useTasks(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["tasks", params],
    queryFn: async () => (await api.get<Paginated<Task>>("/tasks", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export function useTaskMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ["tasks"] });
  return {
    create: useMutation({ mutationFn: async (d: Partial<Task>) => (await api.post("/tasks", d)).data, onSuccess: inv }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: Partial<Task> }) => (await api.patch(`/tasks/${id}`, data)).data,
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/tasks/${id}`)).data, onSuccess: inv }),
  };
}

// ── Notes ────────────────────────────────────────────────────────────────────
export function useNotes(leadId?: string) {
  return useQuery({
    queryKey: ["notes", leadId],
    queryFn: async () => (await api.get<Note[]>("/notes", { params: { leadId } })).data,
    enabled: !!leadId,
  });
}

export function useNoteMutations(leadId?: string) {
  const qc = useQueryClient();
  const inv = () => {
    qc.invalidateQueries({ queryKey: ["notes", leadId] });
    qc.invalidateQueries({ queryKey: ["lead-timeline", leadId] });
  };
  return {
    create: useMutation({ mutationFn: async (d: { leadId: string; body: string; isPinned?: boolean }) => (await api.post("/notes", d)).data, onSuccess: inv }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: { body?: string; isPinned?: boolean } }) => (await api.patch(`/notes/${id}`, data)).data,
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/notes/${id}`)).data, onSuccess: inv }),
  };
}

// ── Students ─────────────────────────────────────────────────────────────────
export function useStudents(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["students", params],
    queryFn: async () => (await api.get<Paginated<Student>>("/students", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export function useStudent(id?: string) {
  return useQuery({
    queryKey: ["student", id],
    queryFn: async () => (await api.get<Student>(`/students/${id}`)).data,
    enabled: !!id,
  });
}

export function useStudentMutations() {
  const qc = useQueryClient();
  const inv = (id?: string) => {
    qc.invalidateQueries({ queryKey: ["students"] });
    qc.invalidateQueries({ queryKey: ["leads"] });
    qc.invalidateQueries({ queryKey: ["admissions"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    if (id) qc.invalidateQueries({ queryKey: ["student", id] });
  };
  return {
    create: useMutation({
      mutationFn: async (data: Record<string, unknown>) => (await api.post("/students", data)).data,
      onSuccess: () => inv(),
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/students/${id}`)).data, onSuccess: () => inv() }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: Partial<Student> }) => (await api.patch(`/students/${id}`, data)).data,
      onSuccess: (_d, v) => inv(v.id),
    }),
  };
}

// ── Payments ─────────────────────────────────────────────────────────────────
export function usePayments(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["payments", params],
    queryFn: async () => (await api.get<Paginated<Payment>>("/payments", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export interface PaymentSummary {
  collected: number;
  billed: number;
  pending: number;
  studentsWithDues: number;
  totalAdmissions: number;
}

export function usePaymentSummary() {
  return useQuery({
    queryKey: ["payments", "summary"],
    queryFn: async () => (await api.get<PaymentSummary>("/payments/summary")).data,
  });
}

export interface StudentDue {
  studentId: string;
  name: string;
  phone: string;
  rollNo: string;
  course: string | null;
  courseColor: string | null;
  netFee: number;
  paid: number;
  pending: number;
  reminderAt: string | null;
}

export function useConfig() {
  return useQuery({
    queryKey: ["config"],
    queryFn: async () => (await api.get<{ authDisabled: boolean; shareUrl: string | null }>("/config")).data,
    staleTime: Infinity,
  });
}

// ── Batches ──────────────────────────────────────────────────────────────────
export interface Batch {
  id: string;
  name: string;
  courseId: string | null;
  days: string[];
  startTime: string | null;
  endTime: string | null;
  isActive: boolean;
  course?: { id: string; name: string; color: string } | null;
}

export function useBatches(courseId?: string) {
  return useQuery({
    queryKey: ["batches", courseId ?? "all"],
    queryFn: async () => (await api.get<Batch[]>("/batches", { params: courseId ? { courseId } : {} })).data,
  });
}

export function useBatchMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ["batches"] });
  return {
    create: useMutation({ mutationFn: async (data: Record<string, unknown>) => (await api.post("/batches", data)).data, onSuccess: inv }),
    update: useMutation({ mutationFn: async ({ id, data }: { id: string; data: Record<string, unknown> }) => (await api.patch(`/batches/${id}`, data)).data, onSuccess: inv }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/batches/${id}`)).data, onSuccess: inv }),
  };
}

export function usePaymentDues() {
  return useQuery({
    queryKey: ["payments", "dues"],
    queryFn: async () => (await api.get<StudentDue[]>("/payments/dues")).data,
  });
}

export function useSetFeeReminder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { studentId: string; dueAt: string }) => (await api.post("/payments/set-reminder", input)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });
}

export function usePaymentMutations() {
  const qc = useQueryClient();
  const inv = () => {
    qc.invalidateQueries({ queryKey: ["payments"] });
    qc.invalidateQueries({ queryKey: ["students"] });
    qc.invalidateQueries({ queryKey: ["student"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  return {
    create: useMutation({ mutationFn: async (d: Partial<Payment>) => (await api.post("/payments", d)).data, onSuccess: inv }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: Partial<Payment> }) => (await api.patch(`/payments/${id}`, data)).data,
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/payments/${id}`)).data, onSuccess: inv }),
  };
}

// ── Admissions ───────────────────────────────────────────────────────────────
export function useAdmissions(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["admissions", params],
    queryFn: async () => (await api.get("/admissions", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export function useConvertLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Record<string, unknown>) => (await api.post("/admissions/convert", data)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leads"] });
      qc.invalidateQueries({ queryKey: ["leads-kanban"] });
      qc.invalidateQueries({ queryKey: ["lead"] });
      qc.invalidateQueries({ queryKey: ["students"] });
      qc.invalidateQueries({ queryKey: ["admissions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

// ── Notifications ────────────────────────────────────────────────────────────
export interface NotificationFeed {
  count: number;
  groups: Record<string, number>;
  items: { id: string; type: string; title: string; body?: string; link?: string; at?: string }[];
}

export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get<NotificationFeed>("/notifications")).data,
    refetchInterval: 60_000,
  });
}

// ── Deletion requests (mark to delete → admin reviews) ────────────────────────
export interface DeletionRequest {
  id: string;
  entity: string;
  entityId: string;
  label: string | null;
  reason: string | null;
  requestedByName: string;
  requestedByRole: string | null;
  createdAt: string;
}

export function useMarkForDeletion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { entity: string; entityId: string; label?: string; reason?: string }) =>
      (await api.post("/deletion-requests", input)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["deletion-requests"] }),
  });
}

export function useDeletionRequests(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["deletion-requests", params],
    queryFn: async () => (await api.get<Paginated<DeletionRequest>>("/deletion-requests", { params })).data,
    placeholderData: keepPreviousData,
  });
}

export function useDeletionRequestCount(enabled = true) {
  return useQuery({
    queryKey: ["deletion-requests", "count"],
    queryFn: async () => (await api.get<{ count: number }>("/deletion-requests/count")).data.count,
    refetchInterval: 60_000,
    enabled,
  });
}

// ── Analytics ────────────────────────────────────────────────────────────────
export function useAnalytics() {
  return useQuery({
    queryKey: ["analytics"],
    queryFn: async () => (await api.get("/analytics")).data,
  });
}

// ── Reports ──────────────────────────────────────────────────────────────────
export function useReport(kind: string, params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["report", kind, params],
    queryFn: async () => (await api.get(`/reports/${kind}`, { params })).data,
  });
}

// ── Campaigns mutations ──────────────────────────────────────────────────────
export function useCampaignMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ["campaigns"] });
  return {
    create: useMutation({ mutationFn: async (d: unknown) => (await api.post("/campaigns", d)).data, onSuccess: inv }),
    update: useMutation({
      mutationFn: async ({ id, data }: { id: string; data: unknown }) => (await api.patch(`/campaigns/${id}`, data)).data,
      onSuccess: inv,
    }),
    remove: useMutation({ mutationFn: async (id: string) => (await api.delete(`/campaigns/${id}`)).data, onSuccess: inv }),
  };
}

// ── Backup ───────────────────────────────────────────────────────────────────
export function useBackups() {
  return useQuery({
    queryKey: ["backups"],
    queryFn: async () => (await api.get<{ name: string; size: number; createdAt: string }[]>("/backup")).data,
  });
}

export function useBackupMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ["backups"] });
  return {
    create: useMutation({ mutationFn: async () => (await api.post("/backup")).data, onSuccess: inv }),
    restore: useMutation({ mutationFn: async (name: string) => (await api.post("/backup/restore", { name })).data }),
    remove: useMutation({ mutationFn: async (name: string) => (await api.delete(`/backup/${name}`)).data, onSuccess: inv }),
  };
}
