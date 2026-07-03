// Mirror of server/src/lib/constants.ts — keep in sync.

export const LEAD_STAGES = [
  "NEW",
  "CONTACTED",
  "INTERESTED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "FOLLOW_UP",
  "NEGOTIATION",
  "JOINED",
  "LOST",
] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const STAGE_META: Record<LeadStage, { label: string; color: string; dot: string }> = {
  NEW: { label: "New Lead", color: "text-slate-700 bg-slate-100 dark:text-slate-200 dark:bg-slate-800", dot: "#64748b" },
  CONTACTED: { label: "Contacted", color: "text-blue-700 bg-blue-100 dark:text-blue-200 dark:bg-blue-950", dot: "#3b82f6" },
  INTERESTED: { label: "Interested", color: "text-violet-700 bg-violet-100 dark:text-violet-200 dark:bg-violet-950", dot: "#8b5cf6" },
  DEMO_SCHEDULED: { label: "Demo Scheduled", color: "text-amber-700 bg-amber-100 dark:text-amber-200 dark:bg-amber-950", dot: "#f59e0b" },
  DEMO_COMPLETED: { label: "Demo Completed", color: "text-cyan-700 bg-cyan-100 dark:text-cyan-200 dark:bg-cyan-950", dot: "#06b6d4" },
  FOLLOW_UP: { label: "Follow Up", color: "text-orange-700 bg-orange-100 dark:text-orange-200 dark:bg-orange-950", dot: "#f97316" },
  NEGOTIATION: { label: "Negotiation", color: "text-fuchsia-700 bg-fuchsia-100 dark:text-fuchsia-200 dark:bg-fuchsia-950", dot: "#d946ef" },
  JOINED: { label: "Joined", color: "text-green-700 bg-green-100 dark:text-green-200 dark:bg-green-950", dot: "#22c55e" },
  LOST: { label: "Lost", color: "text-red-700 bg-red-100 dark:text-red-200 dark:bg-red-950", dot: "#ef4444" },
};

export const LEAD_STATUSES = ["ACTIVE", "CONVERTED", "LOST", "INACTIVE"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_META: Record<Priority, { label: string; color: string }> = {
  LOW: { label: "Low", color: "text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-800" },
  MEDIUM: { label: "Medium", color: "text-amber-700 bg-amber-100 dark:text-amber-200 dark:bg-amber-950" },
  HIGH: { label: "High", color: "text-red-700 bg-red-100 dark:text-red-200 dark:bg-red-950" },
};

export const ROLES = ["ADMIN", "COUNSELOR", "RECEPTION"] as const;
export type Role = (typeof ROLES)[number];

export const PAYMENT_MODES = ["CASH", "CARD", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER"] as const;
export const PAYMENT_STATUSES = ["PAID", "PENDING"] as const;
export const STUDENT_STATUSES = ["ACTIVE", "COMPLETED", "DROPPED"] as const;
export const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
export const PROGRAMS = ["ONLINE", "OFFLINE"] as const;
export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export const WEEKDAY_LABEL: Record<string, string> = { MON: "Mon", TUE: "Tue", WED: "Wed", THU: "Thu", FRI: "Fri", SAT: "Sat", SUN: "Sun" };
export const CAMPAIGN_PLATFORMS = ["META", "FACEBOOK", "INSTAGRAM", "GOOGLE", "OTHER"] as const;
export const TASK_STATUSES = ["PENDING", "COMPLETED"] as const;
export const FOLLOWUP_STATUSES = ["PENDING", "COMPLETED", "MISSED"] as const;
export const BOARDS = ["CBSE", "ICSE", "STATE", "IB", "OTHER"] as const;
