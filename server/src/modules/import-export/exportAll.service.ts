import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../../config/prisma.js";
import { buildWorkbook, type Sheet } from "../../utils/exporters.js";
import { dayjs } from "../../utils/dates.js";
import { logger } from "../../lib/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Easy-to-find folder next to the launcher: C:\ChartWiz\ChartWiz Data (Excel)
const EXPORT_DIR = path.resolve(__dirname, "../../../..", "ChartWiz Data (Excel)");
const LATEST_FILE = "ChartWiz Data (Latest).xlsx";

const fmt = (d: Date | null | undefined) => (d ? dayjs(d).format("YYYY-MM-DD HH:mm") : "");
const day = (d: Date | null | undefined) => (d ? dayjs(d).format("YYYY-MM-DD") : "");

/** Collects every table into a multi-sheet workbook definition. */
export async function gatherAllSheets(): Promise<Sheet[]> {
  const [leads, students, admissions, payments, campaigns, followUps, tasks, courses, users, batches, sources, salaries, attendance, expenses] =
    await Promise.all([
      prisma.lead.findMany({ include: { course: true, source: true, campaign: true, assignedTo: true }, orderBy: { createdAt: "desc" } }),
      prisma.student.findMany({ include: { course: true, admission: true, payments: true }, orderBy: { joinedAt: "desc" } }),
      prisma.admission.findMany({ include: { course: true, student: true, counselor: true }, orderBy: { admissionDate: "desc" } }),
      prisma.payment.findMany({ include: { student: true, collectedBy: true }, orderBy: { createdAt: "desc" } }),
      prisma.campaign.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.followUp.findMany({ include: { lead: true, user: true }, orderBy: { scheduledAt: "desc" } }),
      prisma.task.findMany({ include: { assignee: true, lead: true }, orderBy: { createdAt: "desc" } }),
      prisma.course.findMany({ include: { _count: { select: { leads: true, students: true } } } }),
      prisma.user.findMany({ include: { _count: { select: { createdLeads: true, assignedLeads: true, followUps: true } } } }),
      prisma.batch.findMany({ include: { course: true }, orderBy: { name: "asc" } }),
      prisma.leadSource.findMany({ include: { _count: { select: { leads: true } } }, orderBy: { name: "asc" } }),
      prisma.salaryPayment.findMany({ include: { user: true }, orderBy: { paidAt: "desc" } }),
      prisma.attendance.findMany({ include: { user: true }, orderBy: [{ date: "desc" }] }),
      prisma.expense.findMany({ orderBy: { date: "desc" } }),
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
        { header: "How Heard", key: "howHeard" }, { header: "Remarks", key: "remarks" }, { header: "Joined", key: "joinedAt" },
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
          howHeard: s.howHeard ?? "", remarks: s.remarks ?? "", joinedAt: day(s.joinedAt),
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
      name: "Team",
      columns: [
        { header: "Name", key: "name" }, { header: "Email", key: "email" }, { header: "Role", key: "role" },
        { header: "Phone", key: "phone" }, { header: "Father's Name", key: "fatherName" }, { header: "Qualification", key: "qualification" },
        { header: "Address", key: "address" }, { header: "Leads Generated", key: "leadsGenerated" }, { header: "Assigned Leads", key: "assignedLeads" },
        { header: "Follow-ups", key: "followUps" }, { header: "Active", key: "isActive" }, { header: "Last Login", key: "lastLoginAt" },
      ],
      rows: users.map((u) => ({
        name: u.name, email: u.email, role: u.role, phone: u.phone ?? "",
        fatherName: u.fatherName ?? "", qualification: u.qualification ?? "", address: u.address ?? "",
        leadsGenerated: u._count.createdLeads, assignedLeads: u._count.assignedLeads, followUps: u._count.followUps,
        isActive: u.isActive ? "Yes" : "No", lastLoginAt: fmt(u.lastLoginAt),
      })),
    },
    {
      name: "Salary",
      columns: [
        { header: "Team Member", key: "user" }, { header: "Amount", key: "amount" }, { header: "Paid On", key: "paidAt" },
        { header: "For Month", key: "forMonth" }, { header: "Mode", key: "mode" }, { header: "Notes", key: "notes" },
      ],
      rows: salaries.map((s) => ({
        user: s.user?.name ?? "", amount: s.amount, paidAt: day(s.paidAt), forMonth: s.forMonth ?? "",
        mode: s.mode, notes: s.notes ?? "",
      })),
    },
    {
      name: "Attendance",
      columns: [
        { header: "Team Member", key: "user" }, { header: "Date", key: "date" }, { header: "Status", key: "status" },
        { header: "Marked By", key: "markedBy" },
      ],
      rows: attendance.map((a) => ({
        user: a.user?.name ?? "", date: a.date, status: a.status, markedBy: a.markedBy === "SYSTEM" ? "Auto (login)" : "Admin",
      })),
    },
    {
      name: "Expenses",
      columns: [
        { header: "Title", key: "title" }, { header: "Category", key: "category" }, { header: "Amount", key: "amount" },
        { header: "Date", key: "date" }, { header: "Notes", key: "notes" },
      ],
      rows: expenses.map((e) => ({
        title: e.title, category: e.category, amount: e.amount, date: day(e.date), notes: e.notes ?? "",
      })),
    },
    {
      name: "Batches",
      columns: [
        { header: "Name", key: "name" }, { header: "Course", key: "course" }, { header: "Days", key: "days" },
        { header: "Start", key: "startTime" }, { header: "End", key: "endTime" }, { header: "Active", key: "isActive" },
      ],
      rows: batches.map((b) => {
        let days = "";
        try { days = (JSON.parse(b.days) as string[]).join(", "); } catch { days = ""; }
        return { name: b.name, course: b.course?.name ?? "", days, startTime: b.startTime ?? "", endTime: b.endTime ?? "", isActive: b.isActive ? "Yes" : "No" };
      }),
    },
    {
      name: "Lead Sources",
      columns: [
        { header: "Name", key: "name" }, { header: "Leads", key: "leads" }, { header: "Active", key: "isActive" },
      ],
      rows: sources.map((s) => ({ name: s.name, leads: s._count.leads, isActive: s.isActive ? "Yes" : "No" })),
    },
  ];
  return sheets;
}

export async function buildFullWorkbook() {
  return buildWorkbook(await gatherAllSheets());
}

/**
 * Writes the full-data Excel to the "ChartWiz Data (Excel)" folder next to the launcher:
 *  - "ChartWiz Data (Latest).xlsx"  → always the current data (overwritten)
 *  - dated snapshot per day          → history (last 30 kept)
 */
// Windows-safe file name from a sheet name (e.g. "Follow-ups" -> "Follow-ups.xlsx").
const safeFile = (name: string) => `${name.replace(/[\\/:*?"<>|]/g, "-")}.xlsx`;

let writing = false;
export async function writeDailyExcel(): Promise<string> {
  if (writing) return ""; // never run two exports at once (avoids blocking user actions)
  writing = true;
  try {
    if (!fs.existsSync(EXPORT_DIR)) fs.mkdirSync(EXPORT_DIR, { recursive: true });
    const sheets = await gatherAllSheets();

    // 1) One combined workbook with every table as a sheet.
    const wb = buildWorkbook(sheets);
    const latest = path.join(EXPORT_DIR, LATEST_FILE);
    await wb.xlsx.writeFile(latest);

    // 2) A separate Excel file for each table (Leads.xlsx, Students.xlsx,
    //    Admissions.xlsx, Payments.xlsx, …) in a "Separate Files" subfolder.
    const separateDir = path.join(EXPORT_DIR, "Separate Files");
    if (!fs.existsSync(separateDir)) fs.mkdirSync(separateDir, { recursive: true });
    for (const sheet of sheets) {
      const single = buildWorkbook([sheet]);
      await single.xlsx.writeFile(path.join(separateDir, safeFile(sheet.name)));
    }

    // 3) A dated snapshot of the combined workbook for history.
    const dated = path.join(EXPORT_DIR, `ChartWiz Data ${dayjs().format("YYYY-MM-DD")}.xlsx`);
    await wb.xlsx.writeFile(dated);

    logger.info(`Excel data written: ${LATEST_FILE} + ${sheets.length} separate table files`);
    return latest;
  } finally {
    writing = false;
  }
}

// Debounced "near-instant" refresh — coalesces a burst of changes into ONE write a
// few seconds after activity settles, so it never competes with a user's action.
let refreshTimer: NodeJS.Timeout | null = null;
export function scheduleExcelRefresh(delayMs = 12000): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    refreshTimer = null;
    if (writing) {
      scheduleExcelRefresh(4000); // an export is running; try again shortly
      return;
    }
    try {
      await writeDailyExcel();
    } catch (e) {
      logger.error("Instant Excel refresh failed:", e);
    }
  }, delayMs);
}

/** Keeps the current Excel data on disk fresh (hourly) + daily history snapshots. */
export function startExcelExportScheduler() {
  const run = async () => {
    try {
      await writeDailyExcel();
      const snapshots = fs
        .readdirSync(EXPORT_DIR)
        .filter((f) => f.startsWith("ChartWiz Data ") && f.endsWith(".xlsx") && f !== LATEST_FILE)
        .sort()
        .reverse();
      snapshots.slice(30).forEach((f) => fs.unlinkSync(path.join(EXPORT_DIR, f)));
    } catch (e) {
      logger.error("Excel export failed:", e);
    }
  };
  setTimeout(run, 30_000); // shortly after boot
  setInterval(run, 60 * 60 * 1000); // refresh every hour
}
