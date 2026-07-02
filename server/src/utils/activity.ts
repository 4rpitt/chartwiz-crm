import { prisma } from "../config/prisma.js";
import type { ActivityType } from "../lib/constants.js";

interface LogActivityInput {
  leadId: string;
  userId?: string | null;
  type: ActivityType;
  title: string;
  meta?: Record<string, unknown>;
}

/**
 * Writes a single immutable entry to the lead timeline. Never throws into the caller's
 * transaction path — timeline logging must not break a business operation.
 */
export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    await prisma.activity.create({
      data: {
        leadId: input.leadId,
        userId: input.userId ?? null,
        type: input.type,
        title: input.title,
        meta: input.meta ? JSON.stringify(input.meta) : null,
      },
    });
  } catch (err) {
    // swallow — timeline is best-effort
    console.error("logActivity failed:", err);
  }
}
