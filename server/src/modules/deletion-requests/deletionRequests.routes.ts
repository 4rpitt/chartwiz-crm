import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { getPageParams, paginated } from "../../utils/pagination.js";
import { logAudit } from "../../utils/audit.js";

export const deletionRequestsRouter = Router();
deletionRequestsRouter.use(authenticate);

const ENTITIES = ["Lead", "Student", "Task", "Payment", "FollowUp", "Course", "Campaign", "User"] as const;

const markSchema = z.object({
  entity: z.enum(ENTITIES),
  entityId: z.string().min(1),
  label: z.string().optional().nullable(),
  reason: z.string().optional().nullable(),
});

/** Anyone signed in can request a deletion ("Mark to Delete"). One request per record. */
deletionRequestsRouter.post(
  "/",
  validate({ body: markSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof markSchema>;
    const request = await prisma.deletionRequest.upsert({
      where: { entity_entityId: { entity: b.entity, entityId: b.entityId } },
      update: {
        label: b.label ?? undefined,
        reason: b.reason ?? undefined,
        requestedById: req.user!.sub,
        requestedByName: req.user!.name,
        requestedByRole: req.user!.role,
        createdAt: new Date(),
      },
      create: {
        entity: b.entity,
        entityId: b.entityId,
        label: b.label ?? null,
        reason: b.reason ?? null,
        requestedById: req.user!.sub,
        requestedByName: req.user!.name,
        requestedByRole: req.user!.role,
      },
    });
    res.status(201).json(request);
  })
);

/** Admin: number of pending deletion requests (for the sidebar badge). */
deletionRequestsRouter.get(
  "/count",
  requireRole("ADMIN"),
  asyncHandler(async (_req, res) => {
    res.json({ count: await prisma.deletionRequest.count() });
  })
);

/** Admin: list all pending deletion requests. */
deletionRequestsRouter.get(
  "/",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const page = getPageParams(req.query);
    const where = req.query.entity ? { entity: String(req.query.entity) } : {};
    const [rows, total] = await Promise.all([
      prisma.deletionRequest.findMany({ where, orderBy: { createdAt: "desc" }, skip: page.skip, take: page.take }),
      prisma.deletionRequest.count({ where }),
    ]);
    res.json(paginated(rows, total, page));
  })
);

/** Admin: dismiss a request (keep the record, drop the request). */
deletionRequestsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const r = await prisma.deletionRequest.findUnique({ where: { id: req.params.id } });
    await prisma.deletionRequest.delete({ where: { id: req.params.id } }).catch(() => {});
    if (r) await logAudit({ user: req.user!, action: "UPDATE", entity: "DeletionRequest", entityId: r.entityId, label: `Dismissed request: ${r.label ?? r.entity}` });
    res.json({ ok: true });
  })
);

/** Clears a request for a record that was just deleted (called internally / by admin flow). */
export async function clearDeletionRequest(entity: string, entityId: string): Promise<void> {
  await prisma.deletionRequest.deleteMany({ where: { entity, entityId } }).catch(() => {});
}
