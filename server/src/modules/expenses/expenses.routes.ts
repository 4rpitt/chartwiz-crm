import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { prisma } from "../../config/prisma.js";
import { logAudit } from "../../utils/audit.js";
import { dayjs, lastNMonths } from "../../utils/dates.js";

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
  const [paid, pendingRows, salaries, expenses] = await Promise.all([
    prisma.payment.findMany({ where: { status: "PAID", paidAt: { gte: start, lte: end } }, select: { amount: true } }),
    prisma.payment.findMany({ where: { status: "PENDING" }, select: { amount: true, dueAt: true, createdAt: true } }),
    prisma.salaryPayment.findMany({ where: { paidAt: { gte: start, lte: end } }, include: { user: { select: { name: true } } }, orderBy: { paidAt: "desc" } }),
    prisma.expense.findMany({ where: { date: { gte: start, lte: end } }, orderBy: { date: "desc" } }),
  ]);
  const collected = paid.reduce((a, p) => a + p.amount, 0);
  const salaryTotal = salaries.reduce((a, s) => a + s.amount, 0);
  const expenseTotal = expenses.reduce((a, e) => a + e.amount, 0);
  const totalExpenses = salaryTotal + expenseTotal;
  const pending = pendingRows
    .filter((p) => {
      const d = p.dueAt ?? p.createdAt;
      return d >= start && d <= end;
    })
    .reduce((a, p) => a + p.amount, 0);
  return { collected, salaryTotal, expenseTotal, totalExpenses, profit: collected - totalExpenses, pending, salaries, expenses };
}

/** Full breakdown for one month (defaults to the current month). */
expensesRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const monthStr = typeof req.query.month === "string" && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : dayjs().format("YYYY-MM");
    const start = dayjs(`${monthStr}-01`).startOf("month").toDate();
    const end = dayjs(`${monthStr}-01`).endOf("month").toDate();
    const s = await monthSummary(start, end);
    res.json({
      month: monthStr,
      collected: s.collected,
      salaryTotal: s.salaryTotal,
      expenseTotal: s.expenseTotal,
      totalExpenses: s.totalExpenses,
      profit: s.profit,
      pending: s.pending,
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
        return { month: m.key, label: m.label, collected: s.collected, expenses: s.totalExpenses, profit: s.profit, pending: s.pending };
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
