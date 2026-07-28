/**
 * Pure money arithmetic for the Expenses & Profit module.
 *
 * Kept free of Prisma so the rules that decide what a parent owes and what the
 * institute earned can be tested directly, without a database.
 */

/** A payment as far as the money maths is concerned. */
export interface PaymentLike {
  amount: number;
  status: string;
}

/**
 * Snaps a rupee figure to 2 decimals.
 *
 * Amounts are stored as Float, so repeated addition drifts (0.1 + 0.2 = 0.30000000000000004).
 * Rounding each total once at the end keeps figures from showing that drift, and keeps
 * "paid in full" comparisons from failing by a fraction of a paisa.
 */
export function money(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Total of payments actually received. Pending/failed payments are not revenue. */
export function sumPaid(payments: readonly PaymentLike[]): number {
  return money(payments.filter((p) => p.status === "PAID").reduce((total, p) => total + p.amount, 0));
}

/** Total of a list of amounts (salaries, expenses). */
export function sumAmounts(rows: readonly { amount: number }[]): number {
  return money(rows.reduce((total, r) => total + r.amount, 0));
}

/**
 * What one student still owes: their net fee minus what they have actually paid.
 * Never negative — overpayment shows as settled, not as a negative due.
 */
export function studentPending(netFee: number, payments: readonly PaymentLike[]): number {
  return money(Math.max(0, netFee - sumPaid(payments)));
}

/**
 * Profit for a period.
 *
 * Deliberately based on money COLLECTED, not money invoiced: unpaid fees are tracked
 * separately as dues. Counting them as profit would report income the institute has
 * not received.
 */
export function computeProfit(collected: number, salaryTotal: number, expenseTotal: number): {
  totalExpenses: number;
  profit: number;
} {
  const totalExpenses = money(salaryTotal + expenseTotal);
  return { totalExpenses, profit: money(collected - totalExpenses) };
}
