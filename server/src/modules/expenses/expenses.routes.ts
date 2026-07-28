import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { prisma } from "../../config/prisma.js";
import { logAudit } from "../../utils/audit.js";
import { dayjs, lastNMonths } from "../../utils/dates.js";
import { computeProfit, studentPending, sumAmounts, sumPaid } from "./finance.js";

export const expensesRouter = Router();
// Finances are admin-only.
expensesRouter.use(authenticate, requireRole("ADMIN"));

const CATEGORIES = ["RENT", "UTILITIES", "MARKETING", "SUPPLIES", "MAINTENANCE", "OTHER"] as const;
const expenseSchema = z.object({
  title: z.string().min(1),
  category: z.enum(CATEGORIES).default("OTHER"),
  amount: z.coerce.number().min(0),
  date: z.union([z.string(), z.date()]),
  notes: z.string().optional().nullable(),
});

/**
 * Financial figures for one month:
 *  - collected  : revenue actually received (PAID payments), NOT pending
 *  - salaryTotal: staff salaries paid this month
 *  - expenseTotal: other expenses this month
 *  - totalExpenses = salaries + other
 *  - profit     = collected - totalExpenses  (excludes pending on purpose)
 *  - pending    : fees due this month that are still unpaid
 */
async function monthSummary(start: Date, end: Date) {
  const [paid, salaries, expenses] = await Promise.all([
    prisma.payment.findMany({ where: { status: "PAID", paidAt: { gte: start, lte: end } }, select: { amount: true } }),
    prisma.salaryPayment.findMany({ where: { paidAt: { gte: start, lte: end } }, include: { user: { select: { name: true } } }, orderBy: { paidAt: "desc" } }),
    prisma.expense.findMany({ where: { date: { gte: start, lte: end } }, orderBy: { date: "desc" } }),
  ]);
  // `paid` is already restricted to status PAID by the query above.
  const collected = sumAmounts(paid);
  const salaryTotal = sumAmounts(salaries);
  const expenseTotal = sumAmounts(expenses);
  const { totalExpenses, profit } = computeProfit(collected, salaryTotal, expenseTotal);
  return { collected, salaryTotal, expenseTotal, totalExpenses, profit, salaries, expenses };
}

/**
 * Live outstanding student fees, computed the SAME way as the Payments page:
 * per student, pending = net fee − amount actually paid. Returns the total and
 * the list of students who still owe (largest first).
 */
async function computeDues() {
  const students = await prisma.student.findMany({
    include: { admission: { select: { netFee: true } }, course: { select: { name: true, color: true } }, payments: { select: { amount: true, status: true } } },
  });
  const list = students
    .map((s) => {
      const net = s.admission?.netFee ?? 0;
      return {
        studentId: s.id,
        name: s.name,
        phone: s.phone,
        course: s.course?.name ?? "",
        netFee: net,
        paid: sumPaid(s.payments),
        pending: studentPending(net, s.payments),
      };
    })
    .filter((r) => r.pending > 0)
    .sort((a, b) => b.pending - a.pending);
  return { totalPending: sumAmounts(list.map((r) => ({ amount: r.pending }))), list };
}

/** Full breakdown for one month (defaults to the current month). */
expensesRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const monthStr = typeof req.query.month === "string" && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : dayjs().format("YYYY-MM");
    const start = dayjs(`${monthStr}-01`).startOf("month").toDate();
    const end = dayjs(`${monthStr}-01`).endOf("month").toDate();
    const [s, dues] = await Promise.all([monthSummary(start, end), computeDues()]);
    res.json({
      month: monthStr,
      collected: s.collected,
      salaryTotal: s.salaryTotal,
      expenseTotal: s.expenseTotal,
      totalExpenses: s.totalExpenses,
      profit: s.profit,
      pending: dues.totalPending, // live outstanding student fees
      dues: dues.list, // which students owe, and how much
      salaries: s.salaries.map((x) => ({ id: x.id, user: x.user?.name ?? "", amount: x.amount, paidAt: x.paidAt, mode: x.mode, forMonth: x.forMonth })),
      expenses: s.expenses,
    });
  })
);

/** Per-month totals for the last N months (for history + dashboard trends). */
expensesRouter.get(
  "/history",
  asyncHandler(async (req, res) => {
    const n = Math.min(24, Math.max(1, Number(req.query.months) || 6));
    const months = lastNMonths(n);
    const rows = await Promise.all(
      months.map(async (m) => {
        const s = await monthSummary(m.start, m.end);
        return { month: m.key, label: m.label, collected: s.collected, expenses: s.totalExpenses, profit: s.profit };
      })
    );
    res.json(rows.reverse()); // newest first
  })
);

expensesRouter.post(
  "/",
  validate({ body: expenseSchema }),
  asyncHandler(async (req, res) => {
    const b = req.body as z.infer<typeof expenseSchema>;
    const created = await prisma.expense.create({
      data: { title: b.title, category: b.category, amount: b.amount, date: new Date(b.date), notes: b.notes ?? null, createdById: req.user!.sub },
    });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Expense", entityId: created.id, label: `${b.title} • ₹${b.amount}` });
    res.status(201).json(created);
  })
);

expensesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.expense.delete({ where: { id: req.params.id } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "Expense", entityId: req.params.id, label: req.params.id });
    res.json({ ok: true });
  })
);
