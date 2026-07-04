import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { NotFound } from "../../lib/errors.js";
import { getPageParams, paginated } from "../../utils/pagination.js";
import { logAudit } from "../../utils/audit.js";
import { clearDeletionRequest } from "../deletion-requests/deletionRequests.routes.js";
import { nextRollNo, nextEnrollmentNo, receiptSeqBase, formatReceiptNo } from "../../utils/sequence.js";
import { STUDENT_STATUSES, GENDERS, PROGRAMS, PAYMENT_MODES } from "../../lib/constants.js";

export const studentsRouter = Router();
studentsRouter.use(authenticate);

function feeSummary(payments: { amount: number; status: string }[], netFee: number) {
  const paid = payments.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amount, 0);
  const pending = Math.max(0, netFee - paid);
  return { netFee, paid, pending };
}

studentsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = getPageParams(req.query);
    const where: Record<string, unknown> = {};
    if (req.query.status) where.status = String(req.query.status);
    if (req.query.courseId) where.courseId = String(req.query.courseId);
    if (req.query.search) {
      const s = String(req.query.search);
      where.OR = [
        { name: { contains: s } },
        { phone: { contains: s } },
        { rollNo: { contains: s } },
        { email: { contains: s } },
      ];
    }
    const [rows, total] = await Promise.all([
      prisma.student.findMany({
        where,
        include: {
          course: { select: { id: true, name: true, color: true } },
          admission: { select: { netFee: true, enrollmentNo: true, admissionDate: true } },
          payments: { select: { amount: true, status: true } },
        },
        orderBy: { joinedAt: "desc" },
        skip: page.skip,
        take: page.take,
      }),
      prisma.student.count({ where }),
    ]);
    const data = rows.map((s) => {
      const { payments, ...rest } = s;
      return { ...rest, fees: feeSummary(payments, s.admission?.netFee ?? 0) };
    });
    res.json(paginated(data, total, page));
  })
);

// Add an existing / old student directly (no lead). Optionally creates an admission
// (fees) and a first payment so fee tracking works just like a converted lead.
const createStudentSchema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(3, "Phone is required"),
  email: z.string().optional().nullable(),
  parentName: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  courseId: z.string().optional().nullable(),
  batch: z.string().optional().nullable(),
  preferredProgram: z.enum(PROGRAMS).optional().nullable(),
  aadhaarSubmitted: z.boolean().optional(),
  joinedAt: z.union([z.string(), z.date()]).optional().nullable(),
  totalFee: z.coerce.number().min(0).optional(),
  discount: z.coerce.number().min(0).optional(),
  paymentMode: z.enum(PAYMENT_MODES).optional(),
  initialPayment: z.coerce.number().min(0).optional(),
});

studentsRouter.post(
  "/",
  requireRole("ADMIN", "RECEPTION", "COUNSELOR"),
  validate({ body: createStudentSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof createStudentSchema>;
    const joinedAt = b.joinedAt ? new Date(b.joinedAt) : new Date();
    const rollNo = await nextRollNo();

    const student = await prisma.$transaction(async (tx) => {
      const created = await tx.student.create({
        data: {
          rollNo,
          name: b.name,
          phone: b.phone,
          email: b.email ?? null,
          parentName: b.parentName ?? null,
          city: b.city ?? null,
          state: b.state ?? null,
          courseId: b.courseId ?? null,
          batch: b.batch ?? null,
          preferredProgram: b.preferredProgram ?? null,
          aadhaarSubmitted: b.aadhaarSubmitted ?? false,
          status: "ACTIVE",
          joinedAt,
        },
      });

      // Optional admission (fees) — only when a course & fee are provided.
      if (b.courseId && b.totalFee != null) {
        const totalFee = Number(b.totalFee) || 0;
        const discount = Math.min(Number(b.discount) || 0, totalFee);
        await tx.admission.create({
          data: {
            enrollmentNo: await nextEnrollmentNo(),
            studentId: created.id,
            courseId: b.courseId,
            counselorId: req.user!.role === "COUNSELOR" ? req.user!.sub : null,
            batch: b.batch ?? null,
            admissionDate: joinedAt,
            totalFee,
            discount,
            netFee: totalFee - discount,
            paymentMode: b.paymentMode ?? "CASH",
          },
        });
        const netFee = totalFee - discount;
        const paidNow = Math.min(Number(b.initialPayment) || 0, netFee);
        // Distinct receipt numbers for the paid + pending rows (see receiptSeqBase).
        let receiptSeq = await receiptSeqBase();
        if (paidNow > 0) {
          await tx.payment.create({
            data: {
              receiptNo: formatReceiptNo(++receiptSeq),
              studentId: created.id,
              collectedById: req.user!.sub,
              amount: paidNow,
              mode: b.paymentMode ?? "CASH",
              status: "PAID",
              paidAt: joinedAt,
              installmentNo: 1,
            },
          });
        }
        // Record the remaining balance as a pending payment so it shows under
        // Pending fees and in fee reminders.
        const remaining = netFee - paidNow;
        if (remaining > 0) {
          await tx.payment.create({
            data: {
              receiptNo: formatReceiptNo(++receiptSeq),
              studentId: created.id,
              amount: remaining,
              mode: b.paymentMode ?? "CASH",
              status: "PENDING",
              installmentNo: paidNow > 0 ? 2 : 1,
            },
          });
        }
      }
      return created;
    });

    await logAudit({ user: req.user!, action: "CREATE", entity: "Student", entityId: student.id, label: `${student.name} (${student.rollNo})`, meta: { source: "direct" } });
    res.status(201).json(student);
  })
);

// Bulk import old students from a spreadsheet. Only name is required; unknown
// fields are ignored (empty), extra columns arrive already folded into `remarks`.
const importStudentSchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional().nullable(),
  altPhone: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  parentName: z.string().optional().nullable(),
  className: z.string().optional().nullable(),
  school: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  postalCode: z.string().optional().nullable(),
  aadhaarNo: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  nationality: z.string().optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  courseId: z.string().optional().nullable(),
  batch: z.string().optional().nullable(),
  preferredProgram: z.string().optional().nullable(),
  fatherName: z.string().optional().nullable(),
  fatherContact: z.string().optional().nullable(),
  motherName: z.string().optional().nullable(),
  motherContact: z.string().optional().nullable(),
  guardianName: z.string().optional().nullable(),
  guardianContact: z.string().optional().nullable(),
  emergencyName: z.string().optional().nullable(),
  emergencyContact: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
});

studentsRouter.post(
  "/import",
  requireRole("ADMIN", "RECEPTION", "COUNSELOR"),
  validate({ body: z.object({ rows: z.array(importStudentSchema), skipDuplicates: z.boolean().default(false) }) }),
  asyncHandler(async (req, res) => {
    const { rows, skipDuplicates } = req.body as { rows: Array<z.infer<typeof importStudentSchema>>; skipDuplicates: boolean };
    let imported = 0;
    let skipped = 0;
    const errors: Array<{ row: number; reason: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      try {
        const phone = (r.phone ?? "").trim();
        if (skipDuplicates && phone) {
          const dup = await prisma.student.findFirst({ where: { phone } });
          if (dup) { skipped++; continue; }
        }
        const data: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(r)) {
          if (k === "dateOfBirth") data.dateOfBirth = v ? new Date(String(v)) : null;
          else data[k] = v === "" ? null : v;
        }
        data.phone = phone || "—";
        data.rollNo = await nextRollNo();
        data.status = "ACTIVE";
        await prisma.student.create({ data: data as never });
        imported++;
      } catch (e) {
        errors.push({ row: i + 1, reason: e instanceof Error ? e.message : "Unknown error" });
      }
    }
    await logAudit({ user: req.user!, action: "CREATE", entity: "Student", label: `Imported ${imported} students`, meta: { imported, skipped } });
    res.json({ imported, skipped, errors, total: rows.length });
  })
);

studentsRouter.get(
  "/:id",
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const student = await prisma.student.findUnique({
      where: { id: req.params.id },
      include: {
        course: true,
        admission: { include: { course: true, counselor: { select: { id: true, name: true } } } },
        payments: { orderBy: { createdAt: "desc" }, include: { collectedBy: { select: { id: true, name: true } } } },
        lead: {
          select: {
            id: true,
            code: true,
            source: { select: { name: true, color: true } },
            campaign: { select: { name: true } },
            assignedTo: { select: { id: true, name: true } },
            createdAt: true,
          },
        },
      },
    });
    if (!student) throw NotFound("Student not found");
    const fees = feeSummary(student.payments, student.admission?.netFee ?? 0);
    res.json({ ...student, fees });
  })
);

const opt = z.string().optional().nullable();
const updateStudentSchema = z.object({
  name: z.string().min(1).optional(),
  parentName: opt,
  phone: z.string().optional(),
  altPhone: opt,
  email: opt,
  className: opt,
  school: opt,
  city: opt,
  state: opt,
  batch: opt,
  status: z.enum(STUDENT_STATUSES).optional(),
  // Admission form — personal
  photoUrl: opt,
  dateOfBirth: z.union([z.string(), z.date()]).optional().nullable(),
  gender: z.enum(GENDERS).optional().nullable(),
  nationality: opt,
  address: opt,
  postalCode: opt,
  aadhaarNo: opt,
  aadhaarSubmitted: z.boolean().optional(),
  preferredProgram: z.enum(PROGRAMS).optional().nullable(),
  // parent / guardian
  fatherName: opt,
  fatherOccupation: opt,
  fatherContact: opt,
  motherName: opt,
  motherOccupation: opt,
  motherContact: opt,
  guardianName: opt,
  guardianRelation: opt,
  guardianContact: opt,
  // emergency
  emergencyName: opt,
  emergencyRelation: opt,
  emergencyContact: opt,
  howHeard: opt,
});

studentsRouter.patch(
  "/:id",
  validate({ params: zId, body: updateStudentSchema }),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = { ...req.body };
    if (req.body.dateOfBirth !== undefined) data.dateOfBirth = req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : null;
    res.json(await prisma.student.update({ where: { id: req.params.id }, data }));
  })
);

studentsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const student = await prisma.student.findUnique({ where: { id: req.params.id }, select: { id: true, leadId: true, name: true, rollNo: true } });
    if (!student) throw NotFound("Student not found");

    await prisma.$transaction(async (tx) => {
      // Reset the originating lead back to an active pipeline state (un-converts it).
      if (student.leadId) {
        await tx.lead.update({
          where: { id: student.leadId },
          data: { studentId: null, convertedAt: null, status: "ACTIVE", stage: "NEGOTIATION" },
        });
      }
      // Deleting the student cascades its admission and all payments.
      await tx.student.delete({ where: { id: student.id } });
    });
    await clearDeletionRequest("Student", student.id);
    await logAudit({ user: req.user!, action: "DELETE", entity: "Student", entityId: student.id, label: `${student.name} (${student.rollNo})` });
    res.json({ deleted: true });
  })
);
