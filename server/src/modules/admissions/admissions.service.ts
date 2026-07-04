import { prisma } from "../../config/prisma.js";
import { BadRequest, Conflict, NotFound } from "../../lib/errors.js";
import { logActivity } from "../../utils/activity.js";
import { logAudit } from "../../utils/audit.js";
import { nextEnrollmentNo, nextRollNo, receiptSeqBase, formatReceiptNo } from "../../utils/sequence.js";
import { getPageParams, paginated } from "../../utils/pagination.js";
import type { JwtPayload } from "../../lib/jwt.js";

interface ConvertInput {
  leadId: string;
  courseId: string;
  batch?: string | null;
  admissionDate?: string | Date | null;
  totalFee: number;
  discount?: number;
  paymentMode?: string;
  notes?: string | null;
  initialPayment?: number; // optional first installment recorded immediately
  aadhaarSubmitted?: boolean;
}

/**
 * Converts a lead into a student. Atomic: Student + Admission + (optional) Payment are all
 * created and the Lead is marked CONVERTED with stage JOINED — its history is preserved.
 */
export async function convertLead(user: JwtPayload, input: ConvertInput) {
  const lead = await prisma.lead.findUnique({ where: { id: input.leadId } });
  if (!lead) throw NotFound("Lead not found");
  if (lead.studentId) throw Conflict("This lead has already been converted to a student");

  const totalFee = Number(input.totalFee) || 0;
  const discount = Number(input.discount) || 0;
  if (discount > totalFee) throw BadRequest("Discount cannot exceed total fee");
  const netFee = totalFee - discount;
  const admissionDate = input.admissionDate ? new Date(input.admissionDate) : new Date();

  const [enrollmentNo, rollNo] = await Promise.all([nextEnrollmentNo(), nextRollNo()]);

  const result = await prisma.$transaction(async (tx) => {
    const student = await tx.student.create({
      data: {
        rollNo,
        leadId: lead.id,
        name: lead.studentName,
        parentName: lead.parentName,
        phone: lead.phone,
        altPhone: lead.altPhone,
        email: lead.email,
        className: lead.className,
        school: lead.school,
        city: lead.city,
        state: lead.state,
        courseId: input.courseId,
        batch: input.batch ?? null,
        aadhaarSubmitted: input.aadhaarSubmitted ?? false,
        status: "ACTIVE",
        joinedAt: admissionDate,
      },
    });

    const admission = await tx.admission.create({
      data: {
        enrollmentNo,
        leadId: lead.id,
        studentId: student.id,
        courseId: input.courseId,
        counselorId: lead.assignedToId,
        batch: input.batch ?? null,
        admissionDate,
        totalFee,
        discount,
        netFee,
        paymentMode: input.paymentMode ?? "CASH",
        notes: input.notes ?? null,
      },
    });

    await tx.lead.update({
      where: { id: lead.id },
      data: {
        studentId: student.id,
        convertedAt: admissionDate,
        status: "CONVERTED",
        stage: "JOINED",
        courseId: input.courseId,
      },
    });

    // Immediate payment (if any) + the remaining balance as a PENDING installment,
    // so the dues show under the Payments "Pending" tab and in fee reminders.
    const paidNow = Math.min(Number(input.initialPayment) || 0, netFee);
    // Reserve receipt numbers with a local counter so the paid + pending rows
    // never share a number (findMany can't see uncommitted rows in this tx).
    let receiptSeq = await receiptSeqBase();
    if (paidNow > 0) {
      await tx.payment.create({
        data: {
          receiptNo: formatReceiptNo(++receiptSeq),
          studentId: student.id,
          collectedById: user.sub,
          amount: paidNow,
          mode: input.paymentMode ?? "CASH",
          status: "PAID",
          paidAt: admissionDate,
          installmentNo: 1,
        },
      });
    }
    const remaining = netFee - paidNow;
    if (remaining > 0) {
      await tx.payment.create({
        data: {
          receiptNo: formatReceiptNo(++receiptSeq),
          studentId: student.id,
          amount: remaining,
          mode: input.paymentMode ?? "CASH",
          status: "PENDING",
          installmentNo: paidNow > 0 ? 2 : 1,
        },
      });
    }

    return { student, admission };
  });

  await logActivity({
    leadId: lead.id,
    userId: user.sub,
    type: "ADMISSION_CREATED",
    title: "Admission created — lead converted to student",
    meta: { enrollmentNo, netFee },
  });
  await logAudit({
    user,
    action: "CONVERT",
    entity: "Admission",
    entityId: result.admission.id,
    label: `${result.student.name} → ${enrollmentNo}`,
    meta: { netFee, rollNo: result.student.rollNo },
  });

  return result;
}

export async function listAdmissions(query: Record<string, unknown>) {
  const page = getPageParams(query);
  const where: Record<string, unknown> = {};
  if (query.courseId) where.courseId = String(query.courseId);
  if (query.search) {
    where.OR = [
      { enrollmentNo: { contains: String(query.search) } },
      { student: { name: { contains: String(query.search) } } },
    ];
  }
  const [rows, total] = await Promise.all([
    prisma.admission.findMany({
      where,
      include: {
        course: { select: { id: true, name: true, color: true } },
        student: { select: { id: true, name: true, rollNo: true, phone: true } },
        counselor: { select: { id: true, name: true } },
      },
      orderBy: { admissionDate: "desc" },
      skip: page.skip,
      take: page.take,
    }),
    prisma.admission.count({ where }),
  ]);
  return paginated(rows, total, page);
}

export async function getAdmission(id: string) {
  const adm = await prisma.admission.findUnique({
    where: { id },
    include: {
      course: true,
      counselor: { select: { id: true, name: true } },
      student: { include: { payments: { orderBy: { createdAt: "desc" } } } },
      lead: { select: { id: true, code: true, studentName: true } },
    },
  });
  if (!adm) throw NotFound("Admission not found");
  return adm;
}
