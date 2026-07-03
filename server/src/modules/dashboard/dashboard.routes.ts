import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { prisma } from "../../config/prisma.js";
import {
  startOfToday,
  endOfToday,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  lastNDays,
  lastNMonths,
  dayjs,
} from "../../utils/dates.js";
import { LEAD_STAGES } from "../../lib/constants.js";

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

/** Counselors see only their own leads in dashboard aggregates. */
function leadScope(req: { user?: { role: string; sub: string } }) {
  return req.user!.role === "COUNSELOR" ? { assignedToId: req.user!.sub } : {};
}

dashboardRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const scope = leadScope(req);
    const today0 = startOfToday();
    const today1 = endOfToday();
    const week0 = startOfWeek();
    const month0 = startOfMonth();
    const month1 = endOfMonth();

    const [
      leadsToday,
      leadsWeek,
      leadsMonth,
      totalLeads,
      newLeads,
      lostLeads,
      admissionsToday,
      admissionsMonth,
      totalAdmissions,
      revenueAgg,
      pendingAgg,
      followUpsToday,
      overdueFollowUps,
      convertedLeads,
    ] = await Promise.all([
      prisma.lead.count({ where: { ...scope, createdAt: { gte: today0, lte: today1 } } }),
      prisma.lead.count({ where: { ...scope, createdAt: { gte: week0 } } }),
      prisma.lead.count({ where: { ...scope, createdAt: { gte: month0, lte: month1 } } }),
      prisma.lead.count({ where: scope }),
      prisma.lead.count({ where: { ...scope, stage: "NEW" } }),
      prisma.lead.count({ where: { ...scope, status: "LOST" } }),
      prisma.admission.count({ where: { admissionDate: { gte: today0, lte: today1 } } }),
      prisma.admission.count({ where: { admissionDate: { gte: month0, lte: month1 } } }),
      prisma.admission.count(),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID" } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PENDING" } }),
      prisma.followUp.count({
        where: { ...(req.user!.role === "COUNSELOR" ? { userId: req.user!.sub } : {}), status: "PENDING", scheduledAt: { gte: today0, lte: today1 } },
      }),
      prisma.followUp.count({
        where: { ...(req.user!.role === "COUNSELOR" ? { userId: req.user!.sub } : {}), status: { in: ["PENDING", "MISSED"] }, scheduledAt: { lt: today0 } },
      }),
      prisma.lead.count({ where: { ...scope, status: "CONVERTED" } }),
    ]);

    // Missed calls ≈ overdue/missed follow-ups that were never completed
    const missedCalls = await prisma.followUp.count({
      where: { ...(req.user!.role === "COUNSELOR" ? { userId: req.user!.sub } : {}), status: "MISSED" },
    });

    const totalRevenue = revenueAgg._sum.amount ?? 0;
    // Pending computed like the Payments page: per student, net fee − collected
    // (so the Dashboard and Payments always agree). pendingAgg kept for compatibility.
    void pendingAgg;
    const feeStudents = await prisma.student.findMany({
      select: { admission: { select: { netFee: true } }, payments: { select: { amount: true, status: true } } },
    });
    let pendingRevenue = 0;
    for (const s of feeStudents) {
      const net = s.admission?.netFee ?? 0;
      const paid = s.payments.filter((p) => p.status === "PAID").reduce((a, p) => a + p.amount, 0);
      pendingRevenue += Math.max(0, net - paid);
    }
    const conversionRate = totalLeads > 0 ? (convertedLeads / totalLeads) * 100 : 0;

    // Best campaign & counselor (by admissions/revenue)
    const [bestCampaign, bestCounselor, avgConversionDays] = await Promise.all([
      bestCampaignAgg(),
      bestCounselorAgg(),
      avgConversionTime(scope),
    ]);

    res.json({
      kpis: {
        leadsToday,
        leadsWeek,
        leadsMonth,
        totalLeads,
        newLeads,
        lostLeads,
        admissionsToday,
        admissionsMonth,
        totalAdmissions,
        totalRevenue,
        pendingRevenue,
        followUpsToday,
        overdueFollowUps,
        missedCalls,
        conversionRate: Number(conversionRate.toFixed(1)),
        avgConversionDays,
        bestCampaign,
        bestCounselor,
      },
    });
  })
);

dashboardRouter.get(
  "/charts",
  asyncHandler(async (req, res) => {
    const scope = leadScope(req);

    // Lead trend (last 30 days)
    const days = lastNDays(30);
    const leadTrend = await Promise.all(
      days.map(async (d) => ({
        label: d.label,
        leads: await prisma.lead.count({ where: { ...scope, createdAt: { gte: d.start, lte: d.end } } }),
      }))
    );

    // Admissions & revenue trend (last 12 months)
    const months = lastNMonths(12);
    const admissionsTrend = await Promise.all(
      months.map(async (m) => {
        const [admissions, rev] = await Promise.all([
          prisma.admission.count({ where: { admissionDate: { gte: m.start, lte: m.end } } }),
          prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", paidAt: { gte: m.start, lte: m.end } } }),
        ]);
        return { label: m.label, admissions, revenue: rev._sum.amount ?? 0 };
      })
    );

    // Lead funnel
    const funnel = await Promise.all(
      LEAD_STAGES.map(async (stage) => ({
        stage,
        count: await prisma.lead.count({ where: { ...scope, stage } }),
      }))
    );

    // Source distribution
    const sourceGroup = await prisma.lead.groupBy({
      by: ["sourceId"],
      where: scope,
      _count: { _all: true },
    });
    const sources = await prisma.leadSource.findMany();
    const sourceDistribution = sourceGroup.map((g) => {
      const src = sources.find((s) => s.id === g.sourceId);
      return { name: src?.name ?? "Unknown", color: src?.color ?? "#94a3b8", value: g._count._all };
    });

    // Course popularity (by leads)
    const courseGroup = await prisma.lead.groupBy({ by: ["courseId"], where: scope, _count: { _all: true } });
    const courses = await prisma.course.findMany();
    const coursePopularity = courseGroup
      .filter((g) => g.courseId)
      .map((g) => {
        const c = courses.find((x) => x.id === g.courseId);
        return { name: c?.name ?? "Unknown", color: c?.color ?? "#94a3b8", value: g._count._all };
      });

    // Campaign performance (admissions/revenue per campaign)
    const campaigns = await prisma.campaign.findMany({ take: 8, orderBy: { createdAt: "desc" } });
    const campaignPerformance = await Promise.all(
      campaigns.map(async (c) => {
        const leads = await prisma.lead.findMany({
          where: { campaignId: c.id },
          select: { admission: { select: { netFee: true } } },
        });
        return {
          name: c.name,
          leads: leads.length,
          admissions: leads.filter((l) => l.admission).length,
          revenue: leads.reduce((s, l) => s + (l.admission?.netFee ?? 0), 0),
        };
      })
    );

    // Counselor performance
    const counselors = await prisma.user.findMany({ where: { role: { in: ["COUNSELOR", "ADMIN"] }, isActive: true } });
    const counselorPerformance = await Promise.all(
      counselors.map(async (u) => {
        const [assigned, converted] = await Promise.all([
          prisma.lead.count({ where: { assignedToId: u.id } }),
          prisma.lead.count({ where: { assignedToId: u.id, status: "CONVERTED" } }),
        ]);
        return { name: u.name, assigned, converted, conversion: assigned ? Number(((converted / assigned) * 100).toFixed(1)) : 0 };
      })
    );

    res.json({
      leadTrend,
      admissionsTrend,
      revenueTrend: admissionsTrend.map((m) => ({ label: m.label, revenue: m.revenue })),
      funnel,
      sourceDistribution,
      coursePopularity,
      campaignPerformance,
      counselorPerformance,
    });
  })
);

// ── helpers ──────────────────────────────────────────────────────────────────
async function bestCampaignAgg() {
  const grouped = await prisma.lead.groupBy({
    by: ["campaignId"],
    where: { campaignId: { not: null }, status: "CONVERTED" },
    _count: { _all: true },
  });
  if (!grouped.length) return null;
  grouped.sort((a, b) => b._count._all - a._count._all);
  const top = grouped[0];
  const campaign = await prisma.campaign.findUnique({ where: { id: top.campaignId! } });
  return campaign ? { name: campaign.name, admissions: top._count._all } : null;
}

async function bestCounselorAgg() {
  const grouped = await prisma.lead.groupBy({
    by: ["assignedToId"],
    where: { assignedToId: { not: null }, status: "CONVERTED" },
    _count: { _all: true },
  });
  if (!grouped.length) return null;
  grouped.sort((a, b) => b._count._all - a._count._all);
  const top = grouped[0];
  const user = await prisma.user.findUnique({ where: { id: top.assignedToId! } });
  return user ? { name: user.name, admissions: top._count._all } : null;
}

async function avgConversionTime(scope: Record<string, unknown>) {
  const converted = await prisma.lead.findMany({
    where: { ...scope, status: "CONVERTED", convertedAt: { not: null } },
    select: { createdAt: true, convertedAt: true },
    take: 500,
  });
  if (!converted.length) return 0;
  const totalDays = converted.reduce((sum, l) => sum + dayjs(l.convertedAt!).diff(dayjs(l.createdAt), "day"), 0);
  return Number((totalDays / converted.length).toFixed(1));
}
