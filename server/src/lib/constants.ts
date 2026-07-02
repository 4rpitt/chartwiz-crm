// Shared enumerated values (mirrored on the client in src/types/enums.ts).
// SQLite/Prisma has no native enums, so these constants are the single source of truth
// and are enforced at the edge via Zod.

export const ROLES = ["ADMIN", "COUNSELOR", "RECEPTION"] as const;
export type Role = (typeof ROLES)[number];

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

export const LEAD_STATUSES = ["ACTIVE", "CONVERTED", "LOST", "INACTIVE"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const TASK_STATUSES = ["PENDING", "COMPLETED"] as const;
export const FOLLOWUP_STATUSES = ["PENDING", "COMPLETED", "MISSED"] as const;

export const PAYMENT_MODES = [
  "CASH",
  "CARD",
  "UPI",
  "BANK_TRANSFER",
  "CHEQUE",
  "OTHER",
] as const;
export const PAYMENT_STATUSES = ["PAID", "PENDING"] as const;

export const STUDENT_STATUSES = ["ACTIVE", "COMPLETED", "DROPPED"] as const;

export const GENDERS = ["MALE", "FEMALE", "OTHER"] as const;
export const PROGRAMS = ["ONLINE", "OFFLINE"] as const;

export const CAMPAIGN_PLATFORMS = [
  "META",
  "FACEBOOK",
  "INSTAGRAM",
  "GOOGLE",
  "OTHER",
] as const;

export const ACTIVITY_TYPES = [
  "LEAD_CREATED",
  "LEAD_EDITED",
  "STAGE_CHANGED",
  "STATUS_CHANGED",
  "COUNSELOR_CHANGED",
  "PHONE_CALL",
  "WHATSAPP_OPENED",
  "DEMO_SCHEDULED",
  "DEMO_COMPLETED",
  "FOLLOWUP_ADDED",
  "FOLLOWUP_COMPLETED",
  "NOTE_ADDED",
  "TASK_ADDED",
  "ADMISSION_CREATED",
  "PAYMENT_ADDED",
  "IMPORTED",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const NOTIFICATION_TYPES = [
  "FOLLOWUP_TODAY",
  "FOLLOWUP_OVERDUE",
  "UPCOMING_ADMISSION",
  "PENDING_PAYMENT",
  "NEW_LEAD",
  "TASK_DUE",
  "SYSTEM",
] as const;

// Stage → lead status implications used when a card is dragged on the Kanban board.
export const STAGE_TO_STATUS: Record<string, string> = {
  JOINED: "CONVERTED",
  LOST: "LOST",
};
