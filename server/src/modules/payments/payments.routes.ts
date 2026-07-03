import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { nextReceiptNo } from "../../utils/sequence.js";
import { PAYMENT_MODES, PAYMENT_STATUSES } from "../../lib/constants.js";
import { getPageParams, paginated } from "../../utils/pagination.js";
import { logActivity } from "../../utils/activity.js";
import { logAudit } from "../../utils/audit.js";

export const paymentsRouter = Router();
paymentsRouter.use(authenticate);

const createSchema = z.object({
  studentId: z.string(),
  amount: z.coerce.number().positive(),
  mode: z.enum(PAYMENT_MODES).default("CASH"),
  status: z.enum(PAYMENT_STATUSES).default("PAID"),
  paidAt: z.union([z.string(), z.date()]).optional().nullable(),
  dueAt: z.union([z.string(), z.date()]).optional().nullable(),
  installmentNo: z.coerce.number().int().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const include = {
  student: { select: { id: true, name: true, rollNo: true, leadId: true } },
  collectedBy: { select: { id: true, name: true } },
};

/**
 * Fee summary computed the SAME way as the student profile: per student,
 * pending = net fee − amount collected. This stays correct whether or not a
 * pending balance was recorded as a separate payment row.
 */
paymentsRouter.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const students = await prisma.student.findMany({
      select: {
        admission: { select: { netFee: true } },
        payments: { select: { amount: true, status: true } },
      },
    });
    let collected = 0;
    let billed = 0;
    let pending = 0;
    let studentsWithDues = 0;
    for (const s of students) {
      const net = s.admission?.netFee ?? 0;
      const paid = s.payments.filter((p) => p.status === "PAID").reduce((a, p) => a + p.amount, 0);
      collected += paid;
      billed += net;
      const due = Math.max(0, net - paid);
      pending += due;
      if (due > 0) studentsWithDues++;
    }
    const totalAdmissions = await prisma.admission.count();
    res.json({ collected, billed, pending, studentsWithDues, totalAdmissions });
  })
);

paymentsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = getPageParams(req.query);
    const where: Record<string, unknown> = {};
    if (req.query.studentId) where.studentId = String(req.query.studentId);
    if (req.query.status) where.status = String(req.query.status);
    if (req.query.filter === "pending") where.status = "PENDING";
    const [rows, total] = await Promise.all([
      prisma.payment.findMany({ where, include, orderBy: { createdAt: "desc" }, skip: page.skip, take: page.take }),
      prisma.payment.count({ where }),
    ]);
    res.json(paginated(rows, total, page));
  })
);

paymentsRouter.post(
  "/",
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = {
      ...req.body,
      receiptNo: await nextReceiptNo(),
      collectedById: req.user!.sub,
      paidAt: req.body.status === "PAID" ? new Date(req.body.paidAt ?? Date.now()) : null,
      dueAt: req.body.dueAt ? new Date(req.body.dueAt) : null,
    };
    const payment = await prisma.payment.create({ data: data as never, include });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Payment", entityId: payment.id, label: `${payment.student.name} • ₹${payment.amount} (${payment.receiptNo})` });
    if (payment.student.leadId && payment.status === "PAID") {
      await logActivity({
        leadId: payment.student.leadId,
        userId: req.user!.sub,
        type: "PAYMENT_ADDED",
        title: `Payment received ₹${payment.amount.toLocaleString("en-IN")}`,
        meta: { receiptNo: payment.receiptNo },
      });
    }
    res.status(201).json(payment);
  })
);

paymentsRouter.patch(
  "/:id",
  validate({
    params: zId,
    body: z.object({
      amount: z.coerce.number().positive().optional(),
      mode: z.enum(PAYMENT_MODES).optional(),
      status: z.enum(PAYMENT_STATUSES).optional(),
      paidAt: z.union([z.string(), z.date()]).optional().nullable(),
      dueAt: z.union([z.string(), z.date()]).optional().nullable(),
      notes: z.string().optional().nullable(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = { ...req.body };
    if (req.body.status === "PAID") data.paidAt = new Date(req.body.paidAt ?? Date.now());
    if (req.body.dueAt !== undefined) data.dueAt = req.body.dueAt ? new Date(req.body.dueAt) : null;
    res.json(await prisma.payment.update({ where: { id: req.params.id }, data, include }));
  })
);

paymentsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const p = await prisma.payment.findUnique({ where: { id: req.params.id }, include: { student: { select: { name: true } } } });
    await prisma.payment.delete({ where: { id: req.params.id } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "Payment", entityId: req.params.id, label: p ? `${p.student.name} • ₹${p.amount} (${p.receiptNo})` : req.params.id });
    res.json({ ok: true });
  })
);
