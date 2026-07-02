import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { NotFound, Conflict } from "../../lib/errors.js";
import { logActivity } from "../../utils/activity.js";
import { logAudit } from "../../utils/audit.js";
import { clearDeletionRequest } from "../deletion-requests/deletionRequests.routes.js";
import { nextLeadCode } from "../../utils/sequence.js";
import { getPageParams, paginated } from "../../utils/pagination.js";
import { STAGE_TO_STATUS, LEAD_STAGES } from "../../lib/constants.js";
import type { JwtPayload } from "../../lib/jwt.js";

const leadInclude = {
  course: { select: { id: true, name: true, color: true, fee: true } },
  source: { select: { id: true, name: true, color: true, slug: true } },
  campaign: { select: { id: true, name: true, adSet: true, adName: true, platform: true } },
  assignedTo: { select: { id: true, name: true, avatarColor: true, role: true } },
  createdBy: { select: { id: true, name: true } },
  tags: { include: { tag: true } },
} satisfies Prisma.LeadInclude;

function scopeWhere(user: JwtPayload): Prisma.LeadWhereInput {
  // Counselors only see their own leads; admin & reception see all.
  if (user.role === "COUNSELOR") return { assignedToId: user.sub };
  return {};
}

function buildFilters(q: Record<string, string | undefined>): Prisma.LeadWhereInput {
  const where: Prisma.LeadWhereInput = {};
  if (q.stage) where.stage = q.stage;
  if (q.status) where.status = q.status;
  if (q.priority) where.priority = q.priority;
  if (q.counselorId) where.assignedToId = q.counselorId;
  if (q.campaignId) where.campaignId = q.campaignId;
  if (q.sourceId) where.sourceId = q.sourceId;
  if (q.courseId) where.courseId = q.courseId;
  if (q.city) where.city = { contains: q.city };
  if (q.tag) where.tags = { some: { tag: { name: q.tag } } };
  if (q.dateFrom || q.dateTo) {
    where.createdAt = {};
    if (q.dateFrom) where.createdAt.gte = new Date(q.dateFrom);
    if (q.dateTo) {
      const to = new Date(q.dateTo);
      to.setHours(23, 59, 59, 999);
      where.createdAt.lte = to;
    }
  }
  if (q.search) {
    const s = q.search;
    where.OR = [
      { studentName: { contains: s } },
      { parentName: { contains: s } },
      { phone: { contains: s } },
      { altPhone: { contains: s } },
      { email: { contains: s } },
      { code: { contains: s } },
      { city: { contains: s } },
      { school: { contains: s } },
    ];
  }
  return where;
}

export async function listLeads(user: JwtPayload, query: Record<string, string | undefined>) {
  const page = getPageParams(query);
  const where: Prisma.LeadWhereInput = { AND: [scopeWhere(user), buildFilters(query)] };

  const sortBy = query.sortBy ?? "createdAt";
  const sortDir = (query.sortDir as "asc" | "desc") ?? "desc";
  const orderBy: Prisma.LeadOrderByWithRelationInput = { [sortBy]: sortDir };

  const [rows, total] = await Promise.all([
    prisma.lead.findMany({ where, include: leadInclude, orderBy, skip: page.skip, take: page.take }),
    prisma.lead.count({ where }),
  ]);
  return paginated(rows.map(serializeLead), total, page);
}

export async function getLead(user: JwtPayload, id: string) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: {
      ...leadInclude,
      followUps: { orderBy: { scheduledAt: "desc" }, include: { user: { select: { id: true, name: true } } } },
      tasks: { orderBy: { createdAt: "desc" }, include: { assignee: { select: { id: true, name: true } } } },
      notes: {
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        include: { author: { select: { id: true, name: true, avatarColor: true } } },
      },
      admission: { include: { course: true, student: true } },
      student: { include: { payments: { orderBy: { createdAt: "desc" } } } },
    },
  });
  if (!lead) throw NotFound("Lead not found");
  if (user.role === "COUNSELOR" && lead.assignedToId !== user.sub) throw NotFound("Lead not found");
  return serializeLead(lead);
}

export async function getTimeline(id: string) {
  const items = await prisma.activity.findMany({
    where: { leadId: id },
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, name: true, avatarColor: true } } },
  });
  return items.map((a) => ({ ...a, meta: a.meta ? JSON.parse(a.meta) : null }));
}

export async function createLead(user: JwtPayload, input: Record<string, unknown>) {
  const { tags, ...data } = input as { tags?: string[] } & Record<string, unknown>;
  const code = await nextLeadCode();

  const lead = await prisma.lead.create({
    data: {
      ...(data as Prisma.LeadUncheckedCreateInput),
      email: (data.email as string) || null,
      code,
      createdById: user.sub,
      assignedToId: (data.assignedToId as string) ?? user.sub,
    },
    include: leadInclude,
  });

  if (tags?.length) await syncTags(lead.id, tags);

  await logActivity({ leadId: lead.id, userId: user.sub, type: "LEAD_CREATED", title: "Lead created" });
  await logAudit({ user, action: "CREATE", entity: "Lead", entityId: lead.id, label: `${lead.studentName} (${lead.code})` });
  return serializeLead(lead);
}

export async function updateLead(user: JwtPayload, id: string, input: Record<string, unknown>) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw NotFound("Lead not found");
  if (user.role === "COUNSELOR" && existing.assignedToId !== user.sub) throw NotFound("Lead not found");

  const { tags, ...data } = input as { tags?: string[] } & Record<string, unknown>;

  // Detect meaningful changes for the timeline.
  const stageChanged = data.stage && data.stage !== existing.stage;
  const assigneeChanged =
    data.assignedToId !== undefined && data.assignedToId !== existing.assignedToId;
  const statusChanged = data.status && data.status !== existing.status;

  const lead = await prisma.lead.update({
    where: { id },
    data: { ...(data as Prisma.LeadUncheckedUpdateInput), email: (data.email as string) || null },
    include: leadInclude,
  });

  if (tags) await syncTags(id, tags);

  if (stageChanged) {
    await logActivity({
      leadId: id,
      userId: user.sub,
      type: "STAGE_CHANGED",
      title: `Stage changed to ${data.stage}`,
      meta: { from: existing.stage, to: data.stage },
    });
  }
  if (assigneeChanged) {
    await logActivity({
      leadId: id,
      userId: user.sub,
      type: "COUNSELOR_CHANGED",
      title: "Counselor changed",
      meta: { from: existing.assignedToId, to: data.assignedToId },
    });
  }
  if (statusChanged) {
    await logActivity({
      leadId: id,
      userId: user.sub,
      type: "STATUS_CHANGED",
      title: `Status changed to ${data.status}`,
      meta: { from: existing.status, to: data.status },
    });
  }
  if (!stageChanged && !assigneeChanged && !statusChanged) {
    await logActivity({ leadId: id, userId: user.sub, type: "LEAD_EDITED", title: "Lead details updated" });
  }
  return serializeLead(lead);
}

export async function changeStage(user: JwtPayload, id: string, stage: string) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw NotFound("Lead not found");
  if (user.role === "COUNSELOR" && existing.assignedToId !== user.sub) throw NotFound("Lead not found");

  const impliedStatus = STAGE_TO_STATUS[stage] ?? (existing.status === "LOST" || existing.status === "CONVERTED" ? "ACTIVE" : existing.status);

  const lead = await prisma.lead.update({
    where: { id },
    data: { stage, status: impliedStatus, lastContactAt: new Date() },
    include: leadInclude,
  });
  await logActivity({
    leadId: id,
    userId: user.sub,
    type: "STAGE_CHANGED",
    title: `Moved to ${stage.replace(/_/g, " ")}`,
    meta: { from: existing.stage, to: stage },
  });
  return serializeLead(lead);
}

export async function assignLead(user: JwtPayload, id: string, assignedToId: string | null) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw NotFound("Lead not found");
  const lead = await prisma.lead.update({
    where: { id },
    data: { assignedToId },
    include: leadInclude,
  });
  await logActivity({
    leadId: id,
    userId: user.sub,
    type: "COUNSELOR_CHANGED",
    title: "Counselor reassigned",
    meta: { from: existing.assignedToId, to: assignedToId },
  });
  return serializeLead(lead);
}

export async function logTouch(user: JwtPayload, id: string, kind: "PHONE_CALL" | "WHATSAPP_OPENED") {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw NotFound("Lead not found");
  await prisma.lead.update({ where: { id }, data: { lastContactAt: new Date() } });
  await logActivity({
    leadId: id,
    userId: user.sub,
    type: kind,
    title: kind === "PHONE_CALL" ? "Phone call logged" : "WhatsApp chat opened",
  });
  return { ok: true };
}

export async function deleteLead(user: JwtPayload, id: string) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw NotFound("Lead not found");
  if (existing.studentId) {
    throw Conflict("This lead is converted to a student. Delete the student first.");
  }
  // Cascades remove activities, notes, tasks, follow-ups, and tags.
  await prisma.lead.delete({ where: { id } });
  await clearDeletionRequest("Lead", id);
  await logAudit({ user, action: "DELETE", entity: "Lead", entityId: id, label: `${existing.studentName} (${existing.code})` });
  return { ok: true, deleted: true };
}

export async function kanban(user: JwtPayload, query: Record<string, string | undefined>) {
  const where: Prisma.LeadWhereInput = { AND: [scopeWhere(user), buildFilters(query)] };
  const leads = await prisma.lead.findMany({
    where,
    include: leadInclude,
    orderBy: { updatedAt: "desc" },
    take: 1000,
  });
  const columns = LEAD_STAGES.map((stage) => ({
    stage,
    leads: leads.filter((l) => l.stage === stage).map(serializeLead),
  }));
  return { columns };
}

export async function bulkImport(
  user: JwtPayload,
  rows: Array<Record<string, unknown>>,
  skipDuplicates: boolean
) {
  let imported = 0;
  let skipped = 0;
  const errors: Array<{ row: number; reason: string }> = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const phone = String(row.phone ?? "").trim();
      if (!phone) {
        errors.push({ row: i + 1, reason: "Missing phone" });
        continue;
      }
      if (skipDuplicates) {
        const dup = await prisma.lead.findFirst({ where: { phone } });
        if (dup) {
          skipped++;
          continue;
        }
      }
      const code = await nextLeadCode();
      const { tags, ...data } = row as { tags?: string[] } & Record<string, unknown>;
      const lead = await prisma.lead.create({
        data: {
          ...(data as Prisma.LeadUncheckedCreateInput),
          email: (data.email as string) || null,
          code,
          createdById: user.sub,
          assignedToId: (data.assignedToId as string) ?? user.sub,
        },
      });
      if (tags?.length) await syncTags(lead.id, tags);
      await logActivity({ leadId: lead.id, userId: user.sub, type: "IMPORTED", title: "Imported from file" });
      imported++;
    } catch (e) {
      errors.push({ row: i + 1, reason: e instanceof Error ? e.message : "Unknown error" });
    }
  }
  return { imported, skipped, errors, total: rows.length };
}

// ── helpers ──────────────────────────────────────────────────────────────────
async function syncTags(leadId: string, tagNames: string[]) {
  const cleaned = [...new Set(tagNames.map((t) => t.trim()).filter(Boolean))];
  await prisma.leadTag.deleteMany({ where: { leadId } });
  for (const name of cleaned) {
    const tag = await prisma.tag.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    await prisma.leadTag.create({ data: { leadId, tagId: tag.id } });
  }
}

export function serializeLead(lead: Record<string, unknown> & { tags?: Array<{ tag: { id: string; name: string; color: string } }> }) {
  const { tags, ...rest } = lead;
  return {
    ...rest,
    tags: tags?.map((t) => t.tag) ?? [],
  };
}
