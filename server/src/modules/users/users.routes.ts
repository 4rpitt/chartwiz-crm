import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { hashPassword } from "../../lib/password.js";
import { logAudit } from "../../utils/audit.js";
import { ROLES } from "../../lib/constants.js";
import { strongPassword } from "../auth/auth.schema.js";
import { startOfMonth } from "../../utils/dates.js";

export const usersRouter = Router();
usersRouter.use(authenticate);

const select = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  avatarColor: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
};

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional().nullable(),
  role: z.enum(ROLES).optional(),
  avatarColor: z.string().optional(),
  isActive: z.boolean().optional(),
  password: strongPassword.optional(),
});

/** List counselors/staff with live performance counters. */
usersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    // Hide deactivated (deleted) staff unless explicitly requested.
    const where = req.query.includeInactive === "true" ? {} : { isActive: true };
    const users = await prisma.user.findMany({ where, select, orderBy: { createdAt: "asc" } });
    const monthStart = startOfMonth();
    const enriched = await Promise.all(
      users.map(async (u) => {
        const [assigned, converted, admissionsThisMonth] = await Promise.all([
          prisma.lead.count({ where: { assignedToId: u.id } }),
          prisma.lead.count({ where: { assignedToId: u.id, status: "CONVERTED" } }),
          prisma.admission.count({ where: { counselorId: u.id, admissionDate: { gte: monthStart } } }),
        ]);
        const conversion = assigned > 0 ? (converted / assigned) * 100 : 0;
        return { ...u, stats: { assigned, converted, conversion, admissionsThisMonth } };
      })
    );
    res.json(enriched);
  })
);

/** Lightweight list for assignment dropdowns (all authenticated users). */
usersRouter.get(
  "/options",
  asyncHandler(async (_req, res) => {
    res.json(
      await prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, name: true, role: true, avatarColor: true },
        orderBy: { name: "asc" },
      })
    );
  })
);

usersRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId, body: updateSchema }),
  asyncHandler(async (req, res) => {
    const { password, ...rest } = req.body;
    const data: Record<string, unknown> = { ...rest };
    if (password) data.passwordHash = await hashPassword(password);
    if (rest.email) data.email = String(rest.email).toLowerCase();
    res.json(await prisma.user.update({ where: { id: req.params.id }, data, select }));
  })
);

usersRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user!.sub) {
      return res.status(400).json({ error: { code: "BAD_REQUEST", message: "You cannot delete your own account." } });
    }
    const [assigned, created, admissions] = await Promise.all([
      prisma.lead.count({ where: { assignedToId: req.params.id } }),
      prisma.lead.count({ where: { createdById: req.params.id } }),
      prisma.admission.count({ where: { counselorId: req.params.id } }),
    ]);
    const target = await prisma.user.findUnique({ where: { id: req.params.id }, select: { name: true, role: true } });
    const linked = assigned + created + admissions;
    if (linked > 0) {
      // Preserve attribution on their leads/admissions → deactivate instead of deleting.
      await prisma.user.update({ where: { id: req.params.id }, data: { isActive: false }, select });
      await logAudit({ user: req.user!, action: "DELETE", entity: "User", entityId: req.params.id, label: target ? `${target.name} (${target.role})` : req.params.id, meta: { archived: true, linked } });
      return res.json({ archived: true, linked });
    }
    await prisma.user.delete({ where: { id: req.params.id } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "User", entityId: req.params.id, label: target ? `${target.name} (${target.role})` : req.params.id });
    res.json({ deleted: true });
  })
);
