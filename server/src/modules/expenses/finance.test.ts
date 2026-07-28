import { describe, expect, it } from "vitest";
import { computeProfit, money, studentPending, sumAmounts, sumPaid } from "./finance.js";

describe("money", () => {
  it("removes floating point drift from repeated addition", () => {
    expect(money(0.1 + 0.2)).toBe(0.3);
  });

  it("leaves whole rupees untouched", () => {
    expect(money(25000)).toBe(25000);
  });
});

describe("sumPaid", () => {
  it("counts only payments that were actually received", () => {
    const payments = [
      { amount: 10000, status: "PAID" },
      { amount: 5000, status: "PENDING" },
      { amount: 2500, status: "PAID" },
    ];
    expect(sumPaid(payments)).toBe(12500);
  });

  it("is zero when nothing has been paid", () => {
    expect(sumPaid([{ amount: 9000, status: "PENDING" }])).toBe(0);
    expect(sumPaid([])).toBe(0);
  });
});

describe("studentPending", () => {
  it("is the net fee when no instalment has been paid", () => {
    expect(studentPending(40000, [])).toBe(40000);
  });

  it("subtracts paid instalments from the net fee", () => {
    const payments = [
      { amount: 15000, status: "PAID" },
      { amount: 10000, status: "PAID" },
    ];
    expect(studentPending(40000, payments)).toBe(15000);
  });

  it("ignores pending instalments — scheduling is not paying", () => {
    const payments = [
      { amount: 15000, status: "PAID" },
      { amount: 25000, status: "PENDING" },
    ];
    expect(studentPending(40000, payments)).toBe(25000);
  });

  it("never reports a negative due when a student overpays", () => {
    expect(studentPending(40000, [{ amount: 45000, status: "PAID" }])).toBe(0);
  });

  it("settles exactly to zero despite fractional instalments", () => {
    // 30000 split three ways does not divide cleanly in binary floating point.
    const third = 30000 / 3;
    const payments = [
      { amount: third, status: "PAID" },
      { amount: third, status: "PAID" },
      { amount: third, status: "PAID" },
    ];
    expect(studentPending(30000, payments)).toBe(0);
  });

  it("treats a fee-waived student as owing nothing", () => {
    expect(studentPending(0, [])).toBe(0);
  });
});

describe("computeProfit", () => {
  it("subtracts salaries and expenses from money collected", () => {
    expect(computeProfit(100000, 40000, 15000)).toEqual({
      totalExpenses: 55000,
      profit: 45000,
    });
  });

  it("reports a loss when spending exceeds collection", () => {
    expect(computeProfit(20000, 30000, 5000)).toEqual({
      totalExpenses: 35000,
      profit: -15000,
    });
  });

  it("excludes unpaid dues — profit follows cash received, not fees invoiced", () => {
    // A month where 100000 was invoiced but only 60000 arrived.
    const collected = sumPaid([
      { amount: 60000, status: "PAID" },
      { amount: 40000, status: "PENDING" },
    ]);
    expect(computeProfit(collected, 0, 0).profit).toBe(60000);
  });

  it("is zero, not a rounding artefact, when income matches spending", () => {
    expect(computeProfit(0.3, 0.1, 0.2).profit).toBe(0);
  });
});

describe("sumAmounts", () => {
  it("totals a list of amounts", () => {
    expect(sumAmounts([{ amount: 1200 }, { amount: 800 }, { amount: 50 }])).toBe(2050);
  });

  it("is zero for an empty list", () => {
    expect(sumAmounts([])).toBe(0);
  });
});
