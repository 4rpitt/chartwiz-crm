import { z } from "zod";
import { LEAD_STAGES, LEAD_STATUSES, PRIORITIES } from "../../lib/constants.js";

const dateish = z
  .union([z.string(), z.date()])
  .optional()
  .nullable()
  .transform((v) => (v ? new Date(v) : null));

export const createLeadSchema = z.object({
  studentName: z.string().min(1, "Student name is required"),
  parentName: z.string().optional().nullable(),
  phone: z.string().min(5, "Phone is required"),
  altPhone: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal("")),
  className: z.string().optional().nullable(),
  school: z.string().optional().nullable(),
  board: z.string().optional().nullable(),
  qualification: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  courseId: z.string().optional().nullable(),
  sourceId: z.string().optional().nullable(),
  campaignId: z.string().optional().nullable(),
  utmSource: z.string().optional().nullable(),
  utmMedium: z.string().optional().nullable(),
  utmCampaign: z.string().optional().nullable(),
  utmContent: z.string().optional().nullable(),
  assignedToId: z.string().optional().nullable(),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  stage: z.enum(LEAD_STAGES).default("NEW"),
  status: z.enum(LEAD_STATUSES).default("ACTIVE"),
  leadScore: z.coerce.number().int().min(0).max(100).optional(),
  expectedJoinDate: dateish,
  nextFollowUpAt: dateish,
  remarks: z.string().optional().nullable(),
  tags: z.array(z.string()).optional(),
});

export const updateLeadSchema = createLeadSchema.partial();

export const changeStageSchema = z.object({
  stage: z.enum(LEAD_STAGES),
});

export const assignLeadSchema = z.object({
  assignedToId: z.string().nullable(),
});

export const listLeadsQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
  search: z.string().trim().optional(),
  stage: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  counselorId: z.string().optional(),
  campaignId: z.string().optional(),
  sourceId: z.string().optional(),
  courseId: z.string().optional(),
  city: z.string().optional(),
  tag: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
});

export const bulkImportSchema = z.object({
  rows: z.array(createLeadSchema.extend({ studentName: z.string().min(1) })),
  skipDuplicates: z.boolean().default(true),
});
