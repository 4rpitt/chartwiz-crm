import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { logActivity } from "../../utils/activity.js";
import { logAudit } from "../../utils/audit.js";
import { PRIORITIES, FOLLOWUP_STATUSES } from "../../lib/constants.js";
import { getPageParams, paginated } from "../../utils/pagination.js";
import { startOfToday, endOfToday } from "../../utils/dates.js";

export const followupsRouter = Router();
followupsRouter.use(authenticate);

const createSchema = z.object({
  leadId: z.string(),
  scheduledAt: z.union([z.string(), z.date()]),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  reminder: z.boolean().default(true),
  notes: z.string().optional().nullable(),
});
const updateSchema = z.object({
  scheduledAt: z.union([z.string(), z.date()]).optional(),
  priority: z.enum(PRIORITIES).optional(),
  status: z.enum(FOLLOWUP_STATUSES).optional(),
  reminder: z.boolean().optional(),
  notes: z.string().optional().nullable(),
});

const include = {
  lead: { select: { id: true, code: true, studentName: true, phone: true, stage: true } },
  user: { select: { id: true, name: true, avatarColor: true } },
};

function scope(_req: { user?: { role: string; sub: string } }) {
  // Everyone (staff & admin) sees all follow-ups.
  return {};
}

followupsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = getPageParams(req.query);
    const where: Record<string, unknown> = { ...scope(req) };
    if (req.query.status) where.status = String(req.query.status);
    if (req.query.leadId) where.leadId = String(req.query.leadId);
    if (req.query.filter === "today") where.scheduledAt = { gte: startOfToday(), lte: endOfToday() };
    if (req.query.filter === "overdue") {
      where.scheduledAt = { lt: startOfToday() };
      where.status = "PENDING";
    }
    // Upcoming = pending follow-ups strictly AFTER today (so today's don't also appear here).
    if (req.query.filter === "upcoming") {
      where.scheduledAt = { gt: endOfToday() };
      where.status = "PENDING";
    }
    const [rows, total] = await Promise.all([
      prisma.followUp.findMany({ where, include, orderBy: { scheduledAt: "asc" }, skip: page.skip, take: page.take }),
      prisma.followUp.count({ where }),
    ]);
    res.json(paginated(rows, total, page));
  })
);

followupsRouter.post(
  "/",
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const scheduledAt = new Date(req.body.scheduledAt);
    const fu = await prisma.followUp.create({
      data: { ...req.body, scheduledAt, userId: req.user!.sub },
      include,
    });
    await prisma.lead.update({ where: { id: req.body.leadId }, data: { nextFollowUpAt: scheduledAt } });
    await logActivity({ leadId: req.body.leadId, userId: req.user!.sub, type: "FOLLOWUP_ADDED", title: "Follow-up scheduled", meta: { scheduledAt } });
    await logAudit({ user: req.user!, action: "CREATE", entity: "FollowUp", entityId: fu.id, label: `${fu.lead.studentName} — ${scheduledAt.toLocaleDateString()}` });
    res.status(201).json(fu);
  })
);

followupsRouter.patch(
  "/:id",
  validate({ params: zId, body: updateSchema }),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = { ...req.body };
    if (req.body.scheduledAt) data.scheduledAt = new Date(req.body.scheduledAt);
    if (req.body.status === "COMPLETED") data.completedAt = new Date();
    const fu = await prisma.followUp.update({ where: { id: req.params.id }, data, include });
    if (req.body.status === "COMPLETED") {
      await logActivity({ leadId: fu.leadId, userId: req.user!.sub, type: "FOLLOWUP_COMPLETED", title: "Follow-up completed" });
      // set next pending follow-up on the lead, if any
      const next = await prisma.followUp.findFirst({
        where: { leadId: fu.leadId, status: "PENDING" },
        orderBy: { scheduledAt: "asc" },
      });
      await prisma.lead.update({ where: { id: fu.leadId }, data: { nextFollowUpAt: next?.scheduledAt ?? null, lastContactAt: new Date() } });
    }
    res.json(fu);
  })
);

followupsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    await prisma.followUp.delete({ where: { id: req.params.id } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "FollowUp", entityId: req.params.id });
    res.json({ ok: true });
  })
);
