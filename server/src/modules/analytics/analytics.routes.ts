import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { prisma } from "../../config/prisma.js";
import { lastNMonths, dayjs } from "../../utils/dates.js";

export const analyticsRouter = Router();
analyticsRouter.use(authenticate, requireRole("ADMIN"));

analyticsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [totalLeads, converted, lost, revenuePaid, leads, followUpGroup] = await Promise.all([
      prisma.lead.count(),
      prisma.lead.count({ where: { status: "CONVERTED" } }),
      prisma.lead.count({ where: { status: "LOST" } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID" } }),
      prisma.lead.findMany({ select: { id: true, createdAt: true, convertedAt: true, lastContactAt: true, status: true } }),
      prisma.followUp.groupBy({ by: ["leadId"], _count: { _all: true } }),
    ]);

    const conversionRate = totalLeads ? (converted / totalLeads) * 100 : 0;

    // Average response time = createdAt → first contact (lastContactAt as proxy if no activity)
    const responded = leads.filter((l) => l.lastContactAt);
    const avgResponseHours = responded.length
      ? responded.reduce((s, l) => s + dayjs(l.lastContactAt!).diff(dayjs(l.createdAt), "hour"), 0) / responded.length
      : 0;

    // Average follow-up count per lead
    const avgFollowUps = followUpGroup.length
      ? followUpGroup.reduce((s, g) => s + g._count._all, 0) / followUpGroup.length
      : 0;

    // Average conversion time (days)
    const convertedLeads = leads.filter((l) => l.convertedAt);
    const avgConversionDays = convertedLeads.length
      ? convertedLeads.reduce((s, l) => s + dayjs(l.convertedAt!).diff(dayjs(l.createdAt), "day"), 0) / convertedLeads.length
      : 0;

    // Lead aging buckets (active leads by age)
    const activeLeads = await prisma.lead.findMany({ where: { status: "ACTIVE" }, select: { createdAt: true } });
    const buckets = { "0-3d": 0, "4-7d": 0, "8-14d": 0, "15-30d": 0, "30d+": 0 };
    for (const l of activeLeads) {
      const age = dayjs().diff(dayjs(l.createdAt), "day");
      if (age <= 3) buckets["0-3d"]++;
      else if (age <= 7) buckets["4-7d"]++;
      else if (age <= 14) buckets["8-14d"]++;
      else if (age <= 30) buckets["15-30d"]++;
      else buckets["30d+"]++;
    }
    const leadAging = Object.entries(buckets).map(([range, count]) => ({ range, count }));

    // Best course / campaign / counselor (by admissions)
    const [bestCourse, bestCampaign, bestCounselor] = await Promise.all([
      topBy("courseId", (id) => prisma.course.findUnique({ where: { id } })),
      topBy("campaignId", (id) => prisma.campaign.findUnique({ where: { id } })),
      topBy("assignedToId", (id) => prisma.user.findUnique({ where: { id } })),
    ]);

    // Monthly series (12 months): admissions, revenue, leads
    const months = lastNMonths(12);
    const monthly = await Promise.all(
      months.map(async (m) => {
        const [adm, rev, lds] = await Promise.all([
          prisma.admission.count({ where: { admissionDate: { gte: m.start, lte: m.end } } }),
          prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", paidAt: { gte: m.start, lte: m.end } } }),
          prisma.lead.count({ where: { createdAt: { gte: m.start, lte: m.end } } }),
        ]);
        return { label: m.label, admissions: adm, revenue: rev._sum.amount ?? 0, leads: lds };
      })
    );

    // Revenue growth: latest vs previous month
    const last = monthly[monthly.length - 1]?.revenue ?? 0;
    const prev = monthly[monthly.length - 2]?.revenue ?? 0;
    const revenueGrowth = prev > 0 ? ((last - prev) / prev) * 100 : last > 0 ? 100 : 0;

    res.json({
      summary: {
        totalLeads,
        converted,
        lost,
        conversionRate: Number(conversionRate.toFixed(1)),
        totalRevenue: revenuePaid._sum.amount ?? 0,
        avgResponseHours: Number(avgResponseHours.toFixed(1)),
        avgFollowUps: Number(avgFollowUps.toFixed(1)),
        avgConversionDays: Number(avgConversionDays.toFixed(1)),
        revenueGrowth: Number(revenueGrowth.toFixed(1)),
        bestCourse,
        bestCampaign,
        bestCounselor,
      },
      leadAging,
      monthly,
    });
  })
);

async function topBy(
  field: "courseId" | "campaignId" | "assignedToId",
  lookup: (id: string) => Promise<{ name: string } | null>
) {
  const grouped = await prisma.lead.groupBy({
    by: [field],
    where: { status: "CONVERTED", [field]: { not: null } },
    _count: { _all: true },
  });
  if (!grouped.length) return null;
  grouped.sort((a, b) => b._count._all - a._count._all);
  const top = grouped[0];
  const id = top[field] as string | null;
  if (!id) return null;
  const entity = await lookup(id);
  return entity ? { name: entity.name, count: top._count._all } : null;
}
