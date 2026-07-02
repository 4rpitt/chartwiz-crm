import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { prisma } from "../../config/prisma.js";
import { dayjs } from "../../utils/dates.js";
import { streamPeriodReport } from "./reports.pdf.js";

export const reportsRouter = Router();
reportsRouter.use(authenticate, requireRole("ADMIN"));

/** Detailed multi-section PDF report for a period: week | month | 3m | 6m | 1y. */
reportsRouter.get(
  "/full-pdf",
  asyncHandler(async (req, res) => {
    await streamPeriodReport(res, String(req.query.period ?? "month"));
  })
);

function range(req: { query: Record<string, unknown> }) {
  const preset = String(req.query.preset ?? "");
  let from = req.query.from ? dayjs(String(req.query.from)) : dayjs().startOf("month");
  let to = req.query.to ? dayjs(String(req.query.to)) : dayjs().endOf("day");
  if (preset === "daily") {
    from = dayjs().startOf("day");
    to = dayjs().endOf("day");
  } else if (preset === "weekly") {
    from = dayjs().startOf("week");
    to = dayjs().endOf("week");
  } else if (preset === "monthly") {
    from = dayjs().startOf("month");
    to = dayjs().endOf("month");
  }
  return { from: from.toDate(), to: to.toDate(), fromLabel: from.format("DD MMM YYYY"), toLabel: to.format("DD MMM YYYY") };
}

/** Summary report (daily/weekly/monthly) */
reportsRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const { from, to, fromLabel, toLabel } = range(req);
    const [newLeads, admissions, revenue, lost, byStage, bySource] = await Promise.all([
      prisma.lead.count({ where: { createdAt: { gte: from, lte: to } } }),
      prisma.admission.count({ where: { admissionDate: { gte: from, lte: to } } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", paidAt: { gte: from, lte: to } } }),
      prisma.lead.count({ where: { status: "LOST", updatedAt: { gte: from, lte: to } } }),
      prisma.lead.groupBy({ by: ["stage"], where: { createdAt: { gte: from, lte: to } }, _count: { _all: true } }),
      prisma.lead.groupBy({ by: ["sourceId"], where: { createdAt: { gte: from, lte: to } }, _count: { _all: true } }),
    ]);
    const sources = await prisma.leadSource.findMany();
    res.json({
      range: { from: fromLabel, to: toLabel },
      totals: { newLeads, admissions, revenue: revenue._sum.amount ?? 0, lost, conversion: newLeads ? Number(((admissions / newLeads) * 100).toFixed(1)) : 0 },
      byStage: byStage.map((s) => ({ stage: s.stage, count: s._count._all })),
      bySource: bySource.map((s) => ({ name: sources.find((x) => x.id === s.sourceId)?.name ?? "Unknown", count: s._count._all })),
    });
  })
);

/** Campaign report */
reportsRouter.get(
  "/campaigns",
  asyncHandler(async (_req, res) => {
    const campaigns = await prisma.campaign.findMany();
    const rows = await Promise.all(
      campaigns.map(async (c) => {
        const leads = await prisma.lead.findMany({ where: { campaignId: c.id }, select: { status: true, admission: { select: { netFee: true } } } });
        const total = leads.length;
        const admissions = leads.filter((l) => l.admission).length;
        const revenue = leads.reduce((s, l) => s + (l.admission?.netFee ?? 0), 0);
        const spend = c.budget || c.costPerLead * total;
        return {
          name: c.name,
          adSet: c.adSet,
          platform: c.platform,
          leads: total,
          admissions,
          revenue,
          spend,
          costPerLead: total ? Number((spend / total).toFixed(0)) : c.costPerLead,
          roi: spend ? Number((((revenue - spend) / spend) * 100).toFixed(1)) : 0,
          conversion: total ? Number(((admissions / total) * 100).toFixed(1)) : 0,
        };
      })
    );
    res.json({ rows: rows.sort((a, b) => b.revenue - a.revenue) });
  })
);

/** Counselor report */
reportsRouter.get(
  "/counselors",
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({ where: { role: { in: ["COUNSELOR", "ADMIN"] } } });
    const rows = await Promise.all(
      users.map(async (u) => {
        const [assigned, converted, lost, admissions] = await Promise.all([
          prisma.lead.count({ where: { assignedToId: u.id } }),
          prisma.lead.count({ where: { assignedToId: u.id, status: "CONVERTED" } }),
          prisma.lead.count({ where: { assignedToId: u.id, status: "LOST" } }),
          prisma.admission.findMany({ where: { counselorId: u.id }, select: { netFee: true } }),
        ]);
        return {
          name: u.name,
          assigned,
          converted,
          lost,
          revenue: admissions.reduce((s, a) => s + a.netFee, 0),
          conversion: assigned ? Number(((converted / assigned) * 100).toFixed(1)) : 0,
        };
      })
    );
    res.json({ rows: rows.sort((a, b) => b.converted - a.converted) });
  })
);

/** Lost leads report */
reportsRouter.get(
  "/lost-leads",
  asyncHandler(async (_req, res) => {
    const leads = await prisma.lead.findMany({
      where: { status: "LOST" },
      include: { source: true, campaign: true, assignedTo: true, course: true },
      orderBy: { updatedAt: "desc" },
      take: 2000,
    });
    res.json({
      rows: leads.map((l) => ({
        code: l.code,
        studentName: l.studentName,
        phone: l.phone,
        course: l.course?.name ?? "",
        source: l.source?.name ?? "",
        campaign: l.campaign?.name ?? "",
        counselor: l.assignedTo?.name ?? "",
        lastStage: l.stage,
        lostOn: dayjs(l.updatedAt).format("DD MMM YYYY"),
        remarks: l.remarks ?? "",
      })),
    });
  })
);

/** Pending payments report */
reportsRouter.get(
  "/pending-payments",
  asyncHandler(async (_req, res) => {
    const payments = await prisma.payment.findMany({
      where: { status: "PENDING" },
      include: { student: { select: { id: true, name: true, phone: true, rollNo: true } } },
      orderBy: { dueAt: "asc" },
    });
    res.json({
      total: payments.reduce((s, p) => s + p.amount, 0),
      rows: payments.map((p) => ({
        receiptNo: p.receiptNo,
        student: p.student.name,
        rollNo: p.student.rollNo,
        phone: p.student.phone,
        amount: p.amount,
        dueAt: p.dueAt ? dayjs(p.dueAt).format("DD MMM YYYY") : "",
        overdue: p.dueAt ? dayjs(p.dueAt).isBefore(dayjs(), "day") : false,
      })),
    });
  })
);
