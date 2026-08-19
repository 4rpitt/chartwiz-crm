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
  address: true,
  fatherName: true,
  qualification: true,
};

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional().nullable(),
  role: z.enum(ROLES).optional(),
  avatarColor: z.string().optional(),
  isActive: z.boolean().optional(),
  password: strongPassword.optional(),
  address: z.string().optional().nullable(),
  fatherName: z.string().optional().nullable(),
  qualification: z.string().optional().nullable(),
});

const PAY_MODES = ["CASH", "BANK_TRANSFER", "UPI", "CHEQUE", "CARD"] as const;
const salarySchema = z.object({
  amount: z.coerce.number().min(0),
  paidAt: z.union([z.string(), z.date()]),
  forMonth: z.string().optional().nullable(),
  mode: z.enum(PAY_MODES).default("CASH"),
  notes: z.string().optional().nullable(),
});
const attendanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["PRESENT", "ABSENT"]),
});

/**
 * List counselors/staff with live performance counters. Admin only: this is one
 * colleague's numbers shown to another, and the Team page it feeds is already behind
 * AdminRoute in the client. Staff needing names for a dropdown use /options below.
 */
usersRouter.get(
  "/",
  requireRole("ADMIN"),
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

/**
 * Full profile of one team member: details, performance, salary, attendance.
 *
 * Admin only. This returns salary history, and without the gate any signed-in
 * counselor or receptionist could read every colleague's pay — the sibling salary
 * routes below were all gated and this one was missed. The page it feeds is already
 * behind AdminRoute in the client, so nothing legitimate loses access.
 */
usersRouter.get(
  "/:id/profile",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const monthStart = startOfMonth();
    const [user, leadsGenerated, leadsAssigned, converted, admissionsThisMonth, followUpsList, salaries, attendance] = await Promise.all([
      prisma.user.findUnique({ where: { id }, select }),
      prisma.lead.count({ where: { createdById: id } }),
      prisma.lead.count({ where: { assignedToId: id } }),
      prisma.lead.count({ where: { assignedToId: id, status: "CONVERTED" } }),
      prisma.admission.count({ where: { counselorId: id, admissionDate: { gte: monthStart } } }),
      prisma.followUp.findMany({ where: { userId: id }, include: { lead: { select: { studentName: true, code: true } } }, orderBy: { scheduledAt: "desc" }, take: 100 }),
      prisma.salaryPayment.findMany({ where: { userId: id }, orderBy: { paidAt: "desc" } }),
      prisma.attendance.findMany({ where: { userId: id }, orderBy: { date: "desc" }, take: 120 }),
    ]);
    if (!user) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Team member not found" } });

    const conversion = leadsAssigned > 0 ? Math.round((converted / leadsAssigned) * 100) : 0;
    const totalPaid = salaries.reduce((a, s) => a + s.amount, 0);
    const presentDays = attendance.filter((a) => a.status === "PRESENT").length;
    const absentDays = attendance.filter((a) => a.status === "ABSENT").length;

    res.json({
      user,
      performance: {
        leadsGenerated,
        leadsAssigned,
        converted,
        conversion,
        admissionsThisMonth,
        followUpsDone: followUpsList.length,
        followUps: followUpsList.map((f) => ({ id: f.id, date: f.scheduledAt, status: f.status, priority: f.priority, lead: f.lead?.studentName ?? "", code: f.lead?.code ?? "", notes: f.notes ?? "" })),
      },
      salaries,
      salaryTotal: totalPaid,
      attendance,
      attendanceSummary: { present: presentDays, absent: absentDays },
    });
  })
);

/** Add a salary payment for a team member (admin). */
usersRouter.post(
  "/:id/salaries",
  requireRole("ADMIN"),
  validate({ params: zId, body: salarySchema }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof salarySchema>;
    const created = await prisma.salaryPayment.create({
      data: { userId: req.params.id, amount: b.amount, paidAt: new Date(b.paidAt), forMonth: b.forMonth ?? null, mode: b.mode, notes: b.notes ?? null },
    });
    const u = await prisma.user.findUnique({ where: { id: req.params.id }, select: { name: true } });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Salary", entityId: created.id, label: `${u?.name ?? "Team"} • ₹${b.amount}` });
    res.status(201).json(created);
  })
);

usersRouter.delete(
  "/salaries/:sid",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    await prisma.salaryPayment.delete({ where: { id: req.params.sid } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "Salary", entityId: req.params.sid, label: req.params.sid });
    res.json({ ok: true });
  })
);

/** Admin manually marks a team member present/absent for a date (upsert). */
usersRouter.post(
  "/:id/attendance",
  requireRole("ADMIN"),
  validate({ params: zId, body: attendanceSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof attendanceSchema>;
    const row = await prisma.attendance.upsert({
      where: { userId_date: { userId: req.params.id, date: b.date } },
      update: { status: b.status, markedBy: req.user!.sub },
      create: { userId: req.params.id, date: b.date, status: b.status, markedBy: req.user!.sub },
    });
    res.json(row);
  })
);

usersRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId, body: updateSchema }),
  asyncHandler(async (req, res) => {
    const { password, ...rest } = req.body;
    const data: Record<string, unknown> = { ...rest };
    if (password) {
      data.passwordHash = await hashPassword(password);
      // An admin setting a real password ends any one-time sign-in code on that account.
      data.tempPasswordUntil = null;
      data.tempPasswordHash = null;
    }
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
