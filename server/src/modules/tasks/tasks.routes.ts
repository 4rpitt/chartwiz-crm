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
import { clearDeletionRequest } from "../deletion-requests/deletionRequests.routes.js";
import { PRIORITIES, TASK_STATUSES } from "../../lib/constants.js";
import { getPageParams, paginated } from "../../utils/pagination.js";

export const tasksRouter = Router();
tasksRouter.use(authenticate);

const createSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  leadId: z.string().optional().nullable(),
  assigneeId: z.string().optional().nullable(),
  priority: z.enum(PRIORITIES).default("MEDIUM"),
  dueAt: z.union([z.string(), z.date()]).optional().nullable(),
});
const updateSchema = createSchema.partial().extend({
  status: z.enum(TASK_STATUSES).optional(),
});

const include = {
  assignee: { select: { id: true, name: true, avatarColor: true } },
  lead: { select: { id: true, code: true, studentName: true } },
};

tasksRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = getPageParams(req.query);
    const where: Record<string, unknown> = {};
    if (req.query.status) where.status = String(req.query.status);
    if (req.query.assigneeId) where.assigneeId = String(req.query.assigneeId);
    if (req.query.leadId) where.leadId = String(req.query.leadId);
    if (req.query.mine === "true") where.assigneeId = req.user!.sub;
    // Counselors see only their own tasks
    if (req.user!.role === "COUNSELOR") where.assigneeId = req.user!.sub;

    const [rows, total] = await Promise.all([
      prisma.task.findMany({ where, include, orderBy: { createdAt: "desc" }, skip: page.skip, take: page.take }),
      prisma.task.count({ where }),
    ]);
    res.json(paginated(rows, total, page));
  })
);

tasksRouter.post(
  "/",
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const task = await prisma.task.create({
      data: {
        ...req.body,
        dueAt: req.body.dueAt ? new Date(req.body.dueAt) : null,
        assigneeId: req.body.assigneeId ?? req.user!.sub,
      },
      include,
    });
    if (task.leadId) await logActivity({ leadId: task.leadId, userId: req.user!.sub, type: "TASK_ADDED", title: `Task: ${task.title}` });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Task", entityId: task.id, label: task.title });
    res.status(201).json(task);
  })
);

tasksRouter.patch(
  "/:id",
  validate({ params: zId, body: updateSchema }),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = { ...req.body };
    if (req.body.dueAt !== undefined) data.dueAt = req.body.dueAt ? new Date(req.body.dueAt) : null;
    if (req.body.status === "COMPLETED") data.completedAt = new Date();
    if (req.body.status === "PENDING") data.completedAt = null;
    const task = await prisma.task.update({ where: { id: req.params.id }, data, include });
    res.json(task);
  })
);

tasksRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const t = await prisma.task.findUnique({ where: { id: req.params.id }, select: { title: true } });
    await prisma.task.delete({ where: { id: req.params.id } });
    await clearDeletionRequest("Task", req.params.id);
    await logAudit({ user: req.user!, action: "DELETE", entity: "Task", entityId: req.params.id, label: t?.title ?? req.params.id });
    res.json({ ok: true });
  })
);
