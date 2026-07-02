import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { prisma } from "../../config/prisma.js";
import { toCsv, streamExcel, streamPdf, streamWorkbook, type Column } from "../../utils/exporters.js";
import { buildFullWorkbook } from "./exportAll.service.js";
import { dayjs } from "../../utils/dates.js";

export const exportRouter = Router();
exportRouter.use(authenticate);

/** Full database → one multi-sheet Excel workbook (all tables). */
exportRouter.get(
  "/all",
  asyncHandler(async (_req, res) => {
    const wb = await buildFullWorkbook();
    await streamWorkbook(res, `coaching-crm-data_${dayjs().format("YYYY-MM-DD")}`, wb);
  })
);

const fmtDate = (d: Date | null | undefined) => (d ? dayjs(d).format("DD MMM YYYY") : "");

async function getInstituteName() {
  const s = await prisma.setting.findUnique({ where: { key: "instituteName" } });
  try {
    return s ? JSON.parse(s.value) : "Coaching CRM";
  } catch {
    return "Coaching CRM";
  }
}

/** Builds the leads dataset honoring the same filters as the leads list. */
async function buildLeadRows(query: Record<string, unknown>, role: string, userId: string) {
  const where: Record<string, unknown> = {};
  if (role === "COUNSELOR") where.assignedToId = userId;
  if (query.stage) where.stage = String(query.stage);
  if (query.status) where.status = String(query.status);
  if (query.counselorId) where.assignedToId = String(query.counselorId);
  if (query.campaignId) where.campaignId = String(query.campaignId);
  if (query.sourceId) where.sourceId = String(query.sourceId);
  if (query.courseId) where.courseId = String(query.courseId);

  const leads = await prisma.lead.findMany({
    where,
    include: { course: true, source: true, campaign: true, assignedTo: true },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  return leads.map((l) => ({
    code: l.code,
    studentName: l.studentName,
    parentName: l.parentName ?? "",
    phone: l.phone,
    email: l.email ?? "",
    className: l.className ?? "",
    city: l.city ?? "",
    course: l.course?.name ?? "",
    source: l.source?.name ?? "",
    campaign: l.campaign?.name ?? "",
    stage: l.stage,
    status: l.status,
    priority: l.priority,
    counselor: l.assignedTo?.name ?? "",
    leadScore: l.leadScore,
    createdAt: fmtDate(l.createdAt),
    nextFollowUpAt: fmtDate(l.nextFollowUpAt),
  }));
}

const LEAD_COLUMNS: Column[] = [
  { header: "Lead ID", key: "code", width: 12 },
  { header: "Student", key: "studentName", width: 22 },
  { header: "Parent", key: "parentName", width: 20 },
  { header: "Phone", key: "phone", width: 16 },
  { header: "Email", key: "email", width: 24 },
  { header: "Class", key: "className", width: 12 },
  { header: "City", key: "city", width: 14 },
  { header: "Course", key: "course", width: 20 },
  { header: "Source", key: "source", width: 14 },
  { header: "Campaign", key: "campaign", width: 22 },
  { header: "Stage", key: "stage", width: 14 },
  { header: "Status", key: "status", width: 12 },
  { header: "Priority", key: "priority", width: 10 },
  { header: "Counselor", key: "counselor", width: 18 },
  { header: "Score", key: "leadScore", width: 8 },
  { header: "Created", key: "createdAt", width: 14 },
  { header: "Next Follow-up", key: "nextFollowUpAt", width: 16 },
];

exportRouter.get(
  "/leads",
  asyncHandler(async (req, res) => {
    const format = String(req.query.format ?? "csv").toLowerCase();
    const rows = await buildLeadRows(req.query, req.user!.role, req.user!.sub);
    const institute = await getInstituteName();
    const filename = `leads-${dayjs().format("YYYY-MM-DD")}`;

    if (format === "xlsx" || format === "excel") return streamExcel(res, filename, LEAD_COLUMNS, rows, "Leads");
    if (format === "pdf") return streamPdf(res, filename, "Leads Export", LEAD_COLUMNS, rows, { institute, subtitle: `${rows.length} leads` });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
    res.send(toCsv(LEAD_COLUMNS, rows));
  })
);

const STUDENT_COLUMNS: Column[] = [
  { header: "Roll No", key: "rollNo", width: 16 },
  { header: "Name", key: "name", width: 22 },
  { header: "Phone", key: "phone", width: 16 },
  { header: "Course", key: "course", width: 20 },
  { header: "Batch", key: "batch", width: 16 },
  { header: "Net Fee", key: "netFee", width: 12 },
  { header: "Paid", key: "paid", width: 12 },
  { header: "Pending", key: "pending", width: 12 },
  { header: "Status", key: "status", width: 12 },
  { header: "Joined", key: "joinedAt", width: 14 },
];

exportRouter.get(
  "/students",
  asyncHandler(async (req, res) => {
    const format = String(req.query.format ?? "csv").toLowerCase();
    const students = await prisma.student.findMany({
      include: { course: true, admission: true, payments: true },
      orderBy: { joinedAt: "desc" },
      take: 5000,
    });
    const rows = students.map((s) => {
      const paid = s.payments.filter((p) => p.status === "PAID").reduce((a, p) => a + p.amount, 0);
      const net = s.admission?.netFee ?? 0;
      return {
        rollNo: s.rollNo,
        name: s.name,
        phone: s.phone,
        course: s.course?.name ?? "",
        batch: s.batch ?? "",
        netFee: net,
        paid,
        pending: Math.max(0, net - paid),
        status: s.status,
        joinedAt: fmtDate(s.joinedAt),
      };
    });
    const institute = await getInstituteName();
    const filename = `students-${dayjs().format("YYYY-MM-DD")}`;
    if (format === "xlsx" || format === "excel") return streamExcel(res, filename, STUDENT_COLUMNS, rows, "Students");
    if (format === "pdf") return streamPdf(res, filename, "Students Export", STUDENT_COLUMNS, rows, { institute, subtitle: `${rows.length} students` });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
    res.send(toCsv(STUDENT_COLUMNS, rows));
  })
);

const PAYMENT_COLUMNS: Column[] = [
  { header: "Receipt", key: "receiptNo", width: 16 },
  { header: "Student", key: "student", width: 22 },
  { header: "Amount", key: "amount", width: 12 },
  { header: "Mode", key: "mode", width: 12 },
  { header: "Status", key: "status", width: 10 },
  { header: "Paid On", key: "paidAt", width: 14 },
  { header: "Due On", key: "dueAt", width: 14 },
];

exportRouter.get(
  "/payments",
  asyncHandler(async (req, res) => {
    const format = String(req.query.format ?? "csv").toLowerCase();
    const payments = await prisma.payment.findMany({
      include: { student: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    const rows = payments.map((p) => ({
      receiptNo: p.receiptNo,
      student: p.student.name,
      amount: p.amount,
      mode: p.mode,
      status: p.status,
      paidAt: fmtDate(p.paidAt),
      dueAt: fmtDate(p.dueAt),
    }));
    const institute = await getInstituteName();
    const filename = `payments-${dayjs().format("YYYY-MM-DD")}`;
    if (format === "xlsx" || format === "excel") return streamExcel(res, filename, PAYMENT_COLUMNS, rows, "Payments");
    if (format === "pdf") return streamPdf(res, filename, "Payments Export", PAYMENT_COLUMNS, rows, { institute, subtitle: `${rows.length} payments` });
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
    res.send(toCsv(PAYMENT_COLUMNS, rows));
  })
);
