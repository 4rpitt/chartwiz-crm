import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { logAudit } from "../../utils/audit.js";

export const batchesRouter = Router();
batchesRouter.use(authenticate);

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;

const schema = z.object({
  name: z.string().min(1),
  courseId: z.string().optional().nullable(),
  days: z.array(z.enum(DAYS)).default([]),
  startTime: z.string().optional().nullable(),
  endTime: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

function serialize(b: { days: string; [k: string]: unknown }) {
  let days: string[] = [];
  try {
    days = JSON.parse(b.days);
  } catch {
    days = [];
  }
  return { ...b, days };
}

/** List batches (all roles) — used by student forms and the Batches page. */
batchesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const where: Record<string, unknown> = req.query.includeInactive === "true" ? {} : { isActive: true };
    if (req.query.courseId) where.courseId = String(req.query.courseId);
    const batches = await prisma.batch.findMany({
      where,
      orderBy: { name: "asc" },
      include: { course: { select: { id: true, name: true, color: true } } },
    });
    res.json(batches.map(serialize));
  })
);

batchesRouter.post(
  "/",
  requireRole("ADMIN"),
  validate({ body: schema }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof schema>;
    const batch = await prisma.batch.create({
      data: { name: b.name, courseId: b.courseId ?? null, days: JSON.stringify(b.days), startTime: b.startTime ?? null, endTime: b.endTime ?? null, isActive: b.isActive },
    });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Course", entityId: batch.id, label: `Batch: ${batch.name}` });
    res.status(201).json(serialize(batch));
  })
);

batchesRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId, body: schema.partial() }),
  asyncHandler(async (req, res) => {
    const b = req.body as Partial<z.infer<typeof schema>>;
    const data: Record<string, unknown> = { ...b };
    if (b.days) data.days = JSON.stringify(b.days);
    const batch = await prisma.batch.update({ where: { id: req.params.id }, data });
    res.json(serialize(batch));
  })
);

batchesRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const batch = await prisma.batch.findUnique({ where: { id: req.params.id } });
    // students store the batch name (string), so deleting a batch never breaks them.
    await prisma.batch.delete({ where: { id: req.params.id } });
    if (batch) await logAudit({ user: req.user!, action: "DELETE", entity: "Course", entityId: req.params.id, label: `Batch: ${batch.name}` });
    res.json({ deleted: true });
  })
);
