import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../../config/prisma.js";
import { buildWorkbook, type Sheet } from "../../utils/exporters.js";
import { dayjs } from "../../utils/dates.js";
import { logger } from "../../lib/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXPORT_DIR = path.resolve(__dirname, "../../../exports");

const fmt = (d: Date | null | undefined) => (d ? dayjs(d).format("YYYY-MM-DD HH:mm") : "");
const day = (d: Date | null | undefined) => (d ? dayjs(d).format("YYYY-MM-DD") : "");

/** Collects every table into a multi-sheet workbook definition. */
export async function gatherAllSheets(): Promise<Sheet[]> {
  const [leads, students, admissions, payments, campaigns, followUps, tasks, courses, users] =
    await Promise.all([
      prisma.lead.findMany({ include: { course: true, source: true, campaign: true, assignedTo: true }, orderBy: { createdAt: "desc" } }),
      prisma.student.findMany({ include: { course: true, admission: true, payments: true }, orderBy: { joinedAt: "desc" } }),
      prisma.admission.findMany({ include: { course: true, student: true, counselor: true }, orderBy: { admissionDate: "desc" } }),
      prisma.payment.findMany({ include: { student: true, collectedBy: true }, orderBy: { createdAt: "desc" } }),
      prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.followUp.findMany({ include: { lead: true, user: true }, orderBy: { scheduledAt: "desc" } }),
      prisma.task.findMany({ include: { assignee: true, lead: true }, orderBy: { createdAt: "desc" } }),
      prisma.course.findMany({ include: { _count: { select: { leads: true, students: true } } } }),
      prisma.user.findMany(),
    ]);

  const sheets: Sheet[] = [
    {
      name: "Leads",
      columns: [
        { header: "Lead ID", key: "code" }, { header: "Student", key: "studentName" }, { header: "Parent", key: "parentName" },
        { header: "Phone", key: "phone" }, { header: "Alt Phone", key: "altPhone" }, { header: "Email", key: "email" },
        { header: "Class", key: "className" }, { header: "School", key: "school" }, { header: "Board", key: "board" },
        { header: "City", key: "city" }, { header: "State", key: "state" }, { header: "Course", key: "course" },
        { header: "Source", key: "source" }, { header: "Campaign", key: "campaign" }, { header: "Stage", key: "stage" },
        { header: "Status", key: "status" }, { header: "Priority", key: "priority" }, { header: "Score", key: "leadScore" },
        { header: "Counselor", key: "counselor" }, { header: "Created", key: "createdAt" }, { header: "Next Follow-up", key: "nextFollowUpAt" },
        { header: "Remarks", key: "remarks" },
      ],
      rows: leads.map((l) => ({
        code: l.code, studentName: l.studentName, parentName: l.parentName ?? "", phone: l.phone, altPhone: l.altPhone ?? "",
        email: l.email ?? "", className: l.className ?? "", school: l.school ?? "", board: l.board ?? "", city: l.city ?? "",
        state: l.state ?? "", course: l.course?.name ?? "", source: l.source?.name ?? "", campaign: l.campaign?.name ?? "",
        stage: l.stage, status: l.status, priority: l.priority, leadScore: l.leadScore, counselor: l.assignedTo?.name ?? "",
        createdAt: fmt(l.createdAt), nextFollowUpAt: day(l.nextFollowUpAt), remarks: l.remarks ?? "",
      })),
    },
    {
      name: "Students",
      columns: [
        { header: "Roll No", key: "rollNo" }, { header: "Name", key: "name" }, { header: "Phone", key: "phone" },
        { header: "Alt Phone", key: "altPhone" }, { header: "Email", key: "email" }, { header: "Course", key: "course" },
        { header: "Program", key: "preferredProgram" }, { header: "Batch", key: "batch" }, { header: "Status", key: "status" },
        { header: "Net Fee", key: "netFee" }, { header: "Paid", key: "paid" }, { header: "Pending", key: "pending" },
        { header: "Date of Birth", key: "dateOfBirth" }, { header: "Gender", key: "gender" }, { header: "Nationality", key: "nationality" },
        { header: "Address", key: "address" }, { header: "City", key: "city" }, { header: "State", key: "state" },
        { header: "Postal Code", key: "postalCode" }, { header: "Aadhaar No", key: "aadhaarNo" },
        { header: "Father", key: "fatherName" }, { header: "Father Occupation", key: "fatherOccupation" }, { header: "Father Contact", key: "fatherContact" },
        { header: "Mother", key: "motherName" }, { header: "Mother Occupation", key: "motherOccupation" }, { header: "Mother Contact", key: "motherContact" },
        { header: "Guardian", key: "guardianName" }, { header: "Guardian Relation", key: "guardianRelation" }, { header: "Guardian Contact", key: "guardianContact" },
        { header: "Emergency Name", key: "emergencyName" }, { header: "Emergency Relation", key: "emergencyRelation" }, { header: "Emergency Contact", key: "emergencyContact" },
        { header: "How Heard", key: "howHeard" }, { header: "Joined", key: "joinedAt" },
      ],
      rows: students.map((s) => {
        const paid = s.payments.filter((p) => p.status === "PAID").reduce((a, p) => a + p.amount, 0);
        const net = s.admission?.netFee ?? 0;
        return {
          rollNo: s.rollNo, name: s.name, phone: s.phone, altPhone: s.altPhone ?? "", email: s.email ?? "",
          course: s.course?.name ?? "", preferredProgram: s.preferredProgram ?? "", batch: s.batch ?? "", status: s.status,
          netFee: net, paid, pending: Math.max(0, net - paid),
          dateOfBirth: day(s.dateOfBirth), gender: s.gender ?? "", nationality: s.nationality ?? "",
          address: s.address ?? "", city: s.city ?? "", state: s.state ?? "", postalCode: s.postalCode ?? "", aadhaarNo: s.aadhaarNo ?? "",
          fatherName: s.fatherName ?? "", fatherOccupation: s.fatherOccupation ?? "", fatherContact: s.fatherContact ?? "",
          motherName: s.motherName ?? "", motherOccupation: s.motherOccupation ?? "", motherContact: s.motherContact ?? "",
          guardianName: s.guardianName ?? "", guardianRelation: s.guardianRelation ?? "", guardianContact: s.guardianContact ?? "",
          emergencyName: s.emergencyName ?? "", emergencyRelation: s.emergencyRelation ?? "", emergencyContact: s.emergencyContact ?? "",
          howHeard: s.howHeard ?? "", joinedAt: day(s.joinedAt),
        };
      }),
    },
    {
      name: "Admissions",
      columns: [
        { header: "Enrollment", key: "enrollmentNo" }, { header: "Student", key: "student" }, { header: "Course", key: "course" },
        { header: "Batch", key: "batch" }, { header: "Total Fee", key: "totalFee" }, { header: "Discount", key: "discount" },
        { header: "Net Fee", key: "netFee" }, { header: "Mode", key: "paymentMode" }, { header: "Counselor", key: "counselor" },
        { header: "Date", key: "admissionDate" },
      ],
      rows: admissions.map((a) => ({
        enrollmentNo: a.enrollmentNo, student: a.student?.name ?? "", course: a.course?.name ?? "", batch: a.batch ?? "",
        totalFee: a.totalFee, discount: a.discount, netFee: a.netFee, paymentMode: a.paymentMode,
        counselor: a.counselor?.name ?? "", admissionDate: day(a.admissionDate),
      })),
    },
    {
      name: "Payments",
      columns: [
        { header: "Receipt", key: "receiptNo" }, { header: "Student", key: "student" }, { header: "Amount", key: "amount" },
        { header: "Mode", key: "mode" }, { header: "Status", key: "status" }, { header: "Paid On", key: "paidAt" },
        { header: "Due On", key: "dueAt" }, { header: "Collected By", key: "collectedBy" },
      ],
      rows: payments.map((p) => ({
        receiptNo: p.receiptNo, student: p.student?.name ?? "", amount: p.amount, mode: p.mode, status: p.status,
        paidAt: day(p.paidAt), dueAt: day(p.dueAt), collectedBy: p.collectedBy?.name ?? "",
      })),
    },
    {
      name: "Campaigns",
      columns: [
        { header: "Name", key: "name" }, { header: "Ad Set", key: "adSet" }, { header: "Ad Name", key: "adName" },
        { header: "Platform", key: "platform" }, { header: "Budget", key: "budget" }, { header: "Cost/Lead", key: "costPerLead" },
        { header: "Active", key: "isActive" },
      ],
      rows: campaigns.map((c) => ({
        name: c.name, adSet: c.adSet ?? "", adName: c.adName ?? "", platform: c.platform, budget: c.budget,
        costPerLead: c.costPerLead, isActive: c.isActive ? "Yes" : "No",
      })),
    },
    {
      name: "Follow-ups",
      columns: [
        { header: "Lead", key: "lead" }, { header: "Phone", key: "phone" }, { header: "Scheduled", key: "scheduledAt" },
        { header: "Priority", key: "priority" }, { header: "Status", key: "status" }, { header: "Staff", key: "user" },
        { header: "Notes", key: "notes" },
      ],
      rows: followUps.map((f) => ({
        lead: f.lead?.studentName ?? "", phone: f.lead?.phone ?? "", scheduledAt: fmt(f.scheduledAt), priority: f.priority,
        status: f.status, user: f.user?.name ?? "", notes: f.notes ?? "",
      })),
    },
    {
      name: "Tasks",
      columns: [
        { header: "Title", key: "title" }, { header: "Assignee", key: "assignee" }, { header: "Lead", key: "lead" },
        { header: "Priority", key: "priority" }, { header: "Status", key: "status" }, { header: "Due", key: "dueAt" },
      ],
      rows: tasks.map((t) => ({
        title: t.title, assignee: t.assignee?.name ?? "", lead: t.lead?.studentName ?? "", priority: t.priority,
        status: t.status, dueAt: fmt(t.dueAt),
      })),
    },
    {
      name: "Courses",
      columns: [
        { header: "Name", key: "name" }, { header: "Code", key: "code" }, { header: "Fee", key: "fee" },
        { header: "Duration (months)", key: "durationMonths" }, { header: "Leads", key: "leads" }, { header: "Students", key: "students" },
        { header: "Active", key: "isActive" },
      ],
      rows: courses.map((c) => ({
        name: c.name, code: c.code ?? "", fee: c.fee, durationMonths: c.durationMonths ?? "",
        leads: c._count.leads, students: c._count.students, isActive: c.isActive ? "Yes" : "No",
      })),
    },
    {
      name: "Counselors",
      columns: [
        { header: "Name", key: "name" }, { header: "Email", key: "email" }, { header: "Role", key: "role" },
        { header: "Phone", key: "phone" }, { header: "Active", key: "isActive" }, { header: "Last Login", key: "lastLoginAt" },
      ],
      rows: users.map((u) => ({
        name: u.name, email: u.email, role: u.role, phone: u.phone ?? "", isActive: u.isActive ? "Yes" : "No",
        lastLoginAt: fmt(u.lastLoginAt),
      })),
    },
  ];
  return sheets;
}

export async function buildFullWorkbook() {
  return buildWorkbook(await gatherAllSheets());
}

/** Writes a dated full-data Excel file into server/exports (used by the daily scheduler). */
export async function writeDailyExcel(): Promise<string> {
  if (!fs.existsSync(EXPORT_DIR)) fs.mkdirSync(EXPORT_DIR, { recursive: true });
  const wb = await buildFullWorkbook();
  const file = path.join(EXPORT_DIR, `coaching-crm-data_${dayjs().format("YYYY-MM-DD")}.xlsx`);
  await wb.xlsx.writeFile(file);
  logger.info(`Excel snapshot written: ${path.basename(file)}`);
  return file;
}

/** Daily automatic Excel export; keeps the latest 30 snapshots. */
export function startExcelExportScheduler() {
  const run = async () => {
    try {
      await writeDailyExcel();
      const files = fs
        .readdirSync(EXPORT_DIR)
        .filter((f) => f.endsWith(".xlsx"))
        .sort()
        .reverse();
      files.slice(30).forEach((f) => fs.unlinkSync(path.join(EXPORT_DIR, f)));
    } catch (e) {
      logger.error("Daily Excel export failed:", e);
    }
  };
  setTimeout(run, 90_000); // shortly after boot
  setInterval(run, 24 * 60 * 60 * 1000);
}
