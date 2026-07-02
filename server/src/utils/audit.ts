import { prisma } from "../config/prisma.js";
import type { JwtPayload } from "../lib/jwt.js";

type AuditAction = "CREATE" | "UPDATE" | "DELETE" | "CONVERT" | "LOGIN";

interface AuditInput {
  user?: JwtPayload | null;
  action: AuditAction;
  entity: string; // Lead | Student | Payment | Course | Campaign | User | Admission | Task | FollowUp | Auth
  entityId?: string | null;
  label?: string | null;
  meta?: Record<string, unknown>;
}

/**
 * Records an audit trail entry (who did what). Best-effort — never throws into the caller.
 * userName/userRole are denormalized so the log stays readable after users are removed.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.user?.sub ?? null,
        userName: input.user?.name ?? "System",
        userRole: input.user?.role ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        label: input.label ?? null,
        meta: input.meta ? JSON.stringify(input.meta) : null,
      },
    });
  } catch (err) {
    console.error("logAudit failed:", err);
  }
}
