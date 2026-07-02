import { prisma } from "../config/prisma.js";

/**
 * Generates the next human-friendly sequential code for an entity by counting existing
 * rows. Prefix examples: LD- (lead), ADM- (enrollment), ROLL- (student), RCPT- (receipt).
 * Pads to 5 digits. Good enough for a single-tenant local CRM.
 */
function pad(n: number, width = 5): string {
  return String(n).padStart(width, "0");
}

export async function nextLeadCode(): Promise<string> {
  const count = await prisma.lead.count();
  return `LD-${pad(count + 1)}`;
}

export async function nextEnrollmentNo(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.admission.count();
  return `ADM-${year}-${pad(count + 1, 4)}`;
}

export async function nextRollNo(): Promise<string> {
  const year = new Date().getFullYear();
  const count = await prisma.student.count();
  return `ROLL-${year}-${pad(count + 1, 4)}`;
}

export async function nextReceiptNo(): Promise<string> {
  const count = await prisma.payment.count();
  return `RCPT-${pad(count + 1, 6)}`;
}
