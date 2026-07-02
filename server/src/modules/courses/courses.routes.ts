import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { logAudit } from "../../utils/audit.js";

export const coursesRouter = Router();
coursesRouter.use(authenticate);

const schema = z.object({
  name: z.string().min(1),
  code: z.string().optional().nullable(),
  fee: z.coerce.number().min(0).default(0),
  durationMonths: z.coerce.number().int().min(0).optional().nullable(),
  description: z.string().optional().nullable(),
  color: z.string().default("#0ea5e9"),
  isActive: z.boolean().default(true),
});

coursesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    // Hide archived (deleted) courses unless explicitly requested.
    const where = req.query.includeInactive === "true" ? {} : { isActive: true };
    const courses = await prisma.course.findMany({
      where,
      orderBy: { name: "asc" },
      include: { _count: { select: { leads: true, admissions: true, students: true } } },
    });
    res.json(courses);
  })
);

coursesRouter.post(
  "/",
  requireRole("ADMIN"),
  validate({ body: schema }),
  asyncHandler(async (req, res) => {
    const course = await prisma.course.create({ data: req.body });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Course", entityId: course.id, label: course.name });
    res.status(201).json(course);
  })
);

coursesRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId, body: schema.partial() }),
  asyncHandler(async (req, res) => {
    res.json(await prisma.course.update({ where: { id: req.params.id }, data: req.body }));
  })
);

coursesRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const course = await prisma.course.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { leads: true, admissions: true, students: true } } },
    });
    if (!course) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Course not found" } });

    const linked = course._count.leads + course._count.admissions + course._count.students;
    if (linked > 0) {
      // Has history → archive (soft-delete) so existing leads/students stay intact.
      await prisma.course.update({ where: { id: course.id }, data: { isActive: false } });
      await logAudit({ user: req.user!, action: "DELETE", entity: "Course", entityId: course.id, label: course.name, meta: { archived: true, linked } });
      return res.json({ archived: true, linked });
    }
    // No references → remove permanently.
    await prisma.course.delete({ where: { id: course.id } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "Course", entityId: course.id, label: course.name });
    res.json({ deleted: true });
  })
);
