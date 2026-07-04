import { prisma } from "../config/prisma.js";

/**
 * Generates the next human-friendly sequential code for an entity.
 * Prefix examples: LD- (lead), ADM- (enrollment), ROLL- (student), RCPT- (receipt).
 *
 * The next number is derived from the HIGHEST existing number (not a row count), so
 * deleting records never causes a duplicate-code collision on the next insert.
 */
function pad(n: number, width = 5): string {
  return String(n).padStart(width, "0");
}

/** Largest trailing-number found across the given codes (0 if none). */
function maxTrailingNumber(codes: Array<{ code?: string | null } | Record<string, string | null>>, field: string): number {
  let max = 0;
  for (const row of codes) {
    const value = (row as Record<string, string | null>)[field];
    if (!value) continue;
    const m = value.match(/(\d+)\s*$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return max;
}

export async function nextLeadCode(): Promise<string> {
  const rows = await prisma.lead.findMany({ select: { code: true } });
  return `LD-${pad(maxTrailingNumber(rows, "code") + 1)}`;
}

export async function nextEnrollmentNo(): Promise<string> {
  const year = new Date().getFullYear();
  const rows = await prisma.admission.findMany({ select: { enrollmentNo: true } });
  return `ADM-${year}-${pad(maxTrailingNumber(rows, "enrollmentNo") + 1, 4)}`;
}

export async function nextRollNo(): Promise<string> {
  const year = new Date().getFullYear();
  const rows = await prisma.student.findMany({ select: { rollNo: true } });
  return `ROLL-${year}-${pad(maxTrailingNumber(rows, "rollNo") + 1, 4)}`;
}

export async function nextReceiptNo(): Promise<string> {
  const rows = await prisma.payment.findMany({ select: { receiptNo: true } });
  return `RCPT-${pad(maxTrailingNumber(rows, "receiptNo") + 1, 6)}`;
}

/**
 * Highest existing receipt number (0 if none). When creating SEVERAL receipts in
 * one transaction, read this once and drive them with a local counter via
 * {@link formatReceiptNo} — otherwise each nextReceiptNo() reads the same
 * committed max (it can't see the uncommitted rows) and produces duplicates.
 */
export async function receiptSeqBase(): Promise<number> {
  const rows = await prisma.payment.findMany({ select: { receiptNo: true } });
  return maxTrailingNumber(rows, "receiptNo");
}

export function formatReceiptNo(n: number): string {
  return `RCPT-${pad(n, 6)}`;
}
