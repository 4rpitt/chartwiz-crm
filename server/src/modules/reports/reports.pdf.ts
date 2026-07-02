import PDFDocument from "pdfkit";
import type { Response } from "express";
import { prisma } from "../../config/prisma.js";
import { dayjs } from "../../utils/dates.js";

const PERIODS: Record<string, { label: string; months?: number; days?: number }> = {
  week: { label: "Last 7 Days", days: 7 },
  month: { label: "Last 1 Month", months: 1 },
  "3m": { label: "Last 3 Months", months: 3 },
  "6m": { label: "Last 6 Months", months: 6 },
  "1y": { label: "Last 1 Year", months: 12 },
};

const INR = (n: number) => "Rs " + (n ?? 0).toLocaleString("en-IN");

async function instituteName(): Promise<string> {
  const s = await prisma.setting.findUnique({ where: { key: "instituteName" } });
  try {
    return s ? JSON.parse(s.value) : "Coaching CRM";
  } catch {
    return "Coaching CRM";
  }
}

export async function streamPeriodReport(res: Response, periodKey: string) {
  const period = PERIODS[periodKey] ?? PERIODS.month;
  const from = (period.days ? dayjs().subtract(period.days, "day") : dayjs().subtract(period.months ?? 1, "month")).startOf("day").toDate();
  const to = dayjs().endOf("day").toDate();
  const institute = await instituteName();

  // ── gather data ─────────────────────────────────────────────────────────
  const [newLeads, admissions, revAgg, pendingAgg, convertedInPeriod, stageGroup, sourceGroup, sources, courses] =
    await Promise.all([
      prisma.lead.count({ where: { createdAt: { gte: from, lte: to } } }),
      prisma.admission.count({ where: { admissionDate: { gte: from, lte: to } } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PAID", paidAt: { gte: from, lte: to } } }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: "PENDING" } }),
      prisma.lead.count({ where: { status: "CONVERTED", convertedAt: { gte: from, lte: to } } }),
      prisma.lead.groupBy({ by: ["stage"], where: { createdAt: { gte: from, lte: to } }, _count: { _all: true } }),
      prisma.lead.groupBy({ by: ["sourceId"], where: { createdAt: { gte: from, lte: to } }, _count: { _all: true } }),
      prisma.leadSource.findMany(),
      prisma.course.findMany(),
    ]);

  const admissionRows = await prisma.admission.findMany({
    where: { admissionDate: { gte: from, lte: to } },
    include: { student: true, course: true, counselor: true },
    orderBy: { admissionDate: "desc" },
    take: 25,
  });

  // counselor performance in period
  const counselors = await prisma.user.findMany({ where: { role: { in: ["ADMIN", "COUNSELOR"] } } });
  const counselorPerf = await Promise.all(
    counselors.map(async (u) => {
      const admInPeriod = await prisma.admission.findMany({
        where: { counselorId: u.id, admissionDate: { gte: from, lte: to } },
        select: { netFee: true },
      });
      const leadsInPeriod = await prisma.lead.count({ where: { assignedToId: u.id, createdAt: { gte: from, lte: to } } });
      return { name: u.name, leads: leadsInPeriod, admissions: admInPeriod.length, revenue: admInPeriod.reduce((s, a) => s + a.netFee, 0) };
    })
  );

  // campaign performance in period (by admissions revenue from leads created in period)
  const campaigns = await prisma.campaign.findMany();
  const campaignPerf = (
    await Promise.all(
      campaigns.map(async (c) => {
        const leads = await prisma.lead.findMany({
          where: { campaignId: c.id, createdAt: { gte: from, lte: to } },
          select: { admission: { select: { netFee: true } } },
        });
        return {
          name: c.name,
          leads: leads.length,
          admissions: leads.filter((l) => l.admission).length,
          revenue: leads.reduce((s, l) => s + (l.admission?.netFee ?? 0), 0),
        };
      })
    )
  )
    .filter((c) => c.leads > 0)
    .sort((a, b) => b.revenue - a.revenue);

  const courseGroup = await prisma.admission.groupBy({ by: ["courseId"], where: { admissionDate: { gte: from, lte: to } }, _count: { _all: true }, _sum: { netFee: true } });

  const totalRevenue = revAgg._sum.amount ?? 0;
  const pendingRevenue = pendingAgg._sum.amount ?? 0;
  const conversion = newLeads > 0 ? ((convertedInPeriod / newLeads) * 100).toFixed(1) : "0.0";

  // ── render PDF ──────────────────────────────────────────────────────────
  const doc = new PDFDocument({ size: "A4", margin: 40, bufferPages: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="report_${periodKey}_${dayjs().format("YYYY-MM-DD")}.pdf"`);
  doc.pipe(res);

  const PAGE_W = doc.page.width;
  const M = 40;
  const CW = PAGE_W - M * 2;
  const INDIGO = "#6366f1";
  const DARK = "#111827";
  const GRAY = "#6b7280";

  // header band
  doc.rect(0, 0, PAGE_W, 90).fill(INDIGO);
  doc.fillColor("#ffffff").fontSize(20).font("Helvetica-Bold").text(institute, M, 26);
  doc.fontSize(12).font("Helvetica").text("Performance Report", M, 52);
  doc.fontSize(9).fillColor("#e0e7ff").text(`${period.label}  •  ${dayjs(from).format("DD MMM YYYY")} – ${dayjs(to).format("DD MMM YYYY")}`, M, 70);
  doc.fontSize(8).fillColor("#e0e7ff").text(`Generated ${dayjs().format("DD MMM YYYY, h:mm A")}`, M, 70, { width: CW, align: "right" });
  doc.y = 110;

  // KPI cards
  const kpis = [
    ["New Leads", String(newLeads)],
    ["Admissions", String(admissions)],
    ["Conversion", `${conversion}%`],
    ["Revenue", INR(totalRevenue)],
    ["Pending Dues", INR(pendingRevenue)],
  ];
  const cardW = (CW - 16) / 5;
  let x = M;
  const cardY = doc.y;
  kpis.forEach(([label, value]) => {
    doc.roundedRect(x, cardY, cardW, 56, 6).fill("#f3f4f6");
    doc.fillColor(GRAY).fontSize(8).font("Helvetica").text(label.toUpperCase(), x + 8, cardY + 10, { width: cardW - 16 });
    doc.fillColor(DARK).fontSize(13).font("Helvetica-Bold").text(value, x + 8, cardY + 26, { width: cardW - 16, ellipsis: true });
    x += cardW + 4;
  });
  doc.y = cardY + 78;

  // helpers
  const section = (title: string) => {
    if (doc.y > doc.page.height - 120) doc.addPage();
    doc.fillColor(INDIGO).fontSize(12).font("Helvetica-Bold").text(title, M, doc.y);
    doc.moveTo(M, doc.y + 2).lineTo(M + CW, doc.y + 2).strokeColor("#e5e7eb").stroke();
    doc.moveDown(0.6);
  };

  const table = (cols: { header: string; width: number; align?: "left" | "right" }[], rows: string[][]) => {
    const startX = M;
    const drawRow = (cells: string[], opts: { head?: boolean; zebra?: boolean } = {}) => {
      if (doc.y > doc.page.height - 50) doc.addPage();
      const rowY = doc.y;
      const h = 16;
      if (opts.head) doc.rect(startX, rowY - 2, CW, h).fill(INDIGO);
      else if (opts.zebra) doc.rect(startX, rowY - 2, CW, h).fill("#f9fafb");
      let cx = startX;
      doc.font(opts.head ? "Helvetica-Bold" : "Helvetica").fontSize(8.5).fillColor(opts.head ? "#ffffff" : DARK);
      cols.forEach((c, i) => {
        doc.text(cells[i] ?? "", cx + 4, rowY + 2, { width: c.width - 8, align: c.align ?? "left", ellipsis: true, lineBreak: false });
        cx += c.width;
      });
      doc.y = rowY + h;
    };
    drawRow(cols.map((c) => c.header), { head: true });
    rows.forEach((r, i) => drawRow(r, { zebra: i % 2 === 0 }));
    doc.moveDown(0.8);
  };

  // Leads by stage + source (two summaries)
  section("Leads by Stage");
  table(
    [{ header: "Stage", width: CW * 0.6 }, { header: "Count", width: CW * 0.4, align: "right" }],
    stageGroup.map((s) => [s.stage.replace(/_/g, " "), String(s._count._all)])
  );

  section("Leads by Source");
  table(
    [{ header: "Source", width: CW * 0.6 }, { header: "Leads", width: CW * 0.4, align: "right" }],
    sourceGroup
      .map((g) => [sources.find((s) => s.id === g.sourceId)?.name ?? "Unknown", String(g._count._all)])
      .sort((a, b) => Number(b[1]) - Number(a[1]))
  );

  // Admissions by course
  section("Admissions by Course");
  table(
    [{ header: "Course", width: CW * 0.5 }, { header: "Admissions", width: CW * 0.25, align: "right" }, { header: "Revenue", width: CW * 0.25, align: "right" }],
    courseGroup.map((g) => [courses.find((c) => c.id === g.courseId)?.name ?? "Unknown", String(g._count._all), INR(g._sum.netFee ?? 0)])
  );

  // Counselor performance
  section("Counselor Performance");
  table(
    [
      { header: "Counselor", width: CW * 0.4 },
      { header: "Leads", width: CW * 0.2, align: "right" },
      { header: "Admissions", width: CW * 0.2, align: "right" },
      { header: "Revenue", width: CW * 0.2, align: "right" },
    ],
    counselorPerf.sort((a, b) => b.admissions - a.admissions).map((c) => [c.name, String(c.leads), String(c.admissions), INR(c.revenue)])
  );

  // Campaign performance
  if (campaignPerf.length) {
    section("Campaign Performance");
    table(
      [
        { header: "Campaign", width: CW * 0.4 },
        { header: "Leads", width: CW * 0.2, align: "right" },
        { header: "Admissions", width: CW * 0.2, align: "right" },
        { header: "Revenue", width: CW * 0.2, align: "right" },
      ],
      campaignPerf.map((c) => [c.name, String(c.leads), String(c.admissions), INR(c.revenue)])
    );
  }

  // Recent admissions
  if (admissionRows.length) {
    section("Admissions in this Period");
    table(
      [
        { header: "Enrollment", width: CW * 0.22 },
        { header: "Student", width: CW * 0.28 },
        { header: "Course", width: CW * 0.28 },
        { header: "Net Fee", width: CW * 0.22, align: "right" },
      ],
      admissionRows.map((a) => [a.enrollmentNo, a.student?.name ?? "", a.course?.name ?? "", INR(a.netFee)])
    );
  }

  // footer page numbers
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.fontSize(8).fillColor(GRAY).text(`${institute}  •  Page ${i + 1} of ${range.count}`, M, doc.page.height - 30, { width: CW, align: "center" });
  }

  doc.end();
}
