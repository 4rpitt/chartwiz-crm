import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { prisma } from "../../config/prisma.js";
import { startOfToday, endOfToday, daysFromNow } from "../../utils/dates.js";
import { usesDefaultPassword } from "../auth/defaultPassword.js";

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

/** One entry in the live feed. Stated explicitly so new kinds can be added freely. */
interface NotificationItem {
  id: string;
  type:
    | "FOLLOWUP_OVERDUE"
    | "FOLLOWUP_TODAY"
    | "NEW_LEAD"
    | "PENDING_PAYMENT"
    | "UPCOMING_ADMISSION"
    | "SECURITY_WEAK_PASSWORD";
  title: string;
  body: string;
  link: string;
  at: Date | null;
}

/**
 * Computes a live notification feed from current data so it is always accurate without a
 * background job. Counselors are scoped to their own leads.
 */
notificationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    // Everyone (staff & admin) sees all reminders.
    const leadScope = {};
    const fuScope = {};

    const [todayFu, overdueFu, newLeads, pendingPayments, upcomingAdmissions] = await Promise.all([
      prisma.followUp.findMany({
        where: { ...fuScope, status: "PENDING", scheduledAt: { gte: startOfToday(), lte: endOfToday() } },
        include: { lead: { select: { id: true, studentName: true, code: true } } },
        orderBy: { scheduledAt: "asc" },
        take: 20,
      }),
      prisma.followUp.findMany({
        where: { ...fuScope, status: { in: ["PENDING", "MISSED"] }, scheduledAt: { lt: startOfToday() } },
        include: { lead: { select: { id: true, studentName: true, code: true } } },
        orderBy: { scheduledAt: "asc" },
        take: 20,
      }),
      prisma.lead.findMany({
        where: { ...leadScope, stage: "NEW", createdAt: { gte: startOfToday() } },
        select: { id: true, studentName: true, code: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.payment.findMany({
        where: { status: "PENDING", dueAt: { lte: daysFromNow(7) } },
        include: { student: { select: { id: true, name: true } } },
        orderBy: { dueAt: "asc" },
        take: 20,
      }),
      prisma.lead.findMany({
        where: { ...leadScope, status: "ACTIVE", expectedJoinDate: { gte: startOfToday(), lte: daysFromNow(7) } },
        select: { id: true, studentName: true, code: true, expectedJoinDate: true },
        orderBy: { expectedJoinDate: "asc" },
        take: 20,
      }),
    ]);

    const items: NotificationItem[] = [
      ...overdueFu.map((f) => ({
        id: `ovf-${f.id}`,
        type: "FOLLOWUP_OVERDUE" as const,
        title: "Overdue follow-up",
        body: `${f.lead.studentName} (${f.lead.code})`,
        link: `/leads/${f.leadId}`,
        at: f.scheduledAt,
      })),
      ...todayFu.map((f) => ({
        id: `tdf-${f.id}`,
        type: "FOLLOWUP_TODAY" as const,
        title: "Follow-up today",
        body: `${f.lead.studentName} (${f.lead.code})`,
        link: `/leads/${f.leadId}`,
        at: f.scheduledAt,
      })),
      ...newLeads.map((l) => ({
        id: `nl-${l.id}`,
        type: "NEW_LEAD" as const,
        title: "New lead",
        body: `${l.studentName} (${l.code})`,
        link: `/leads/${l.id}`,
        at: l.createdAt,
      })),
      ...pendingPayments.map((p) => ({
        id: `pp-${p.id}`,
        type: "PENDING_PAYMENT" as const,
        title: "Pending payment",
        body: `${p.student.name} • ₹${p.amount.toLocaleString("en-IN")}`,
        link: `/students/${p.studentId}`,
        at: p.dueAt,
      })),
      ...upcomingAdmissions.map((l) => ({
        id: `ua-${l.id}`,
        type: "UPCOMING_ADMISSION" as const,
        title: "Upcoming joining",
        body: `${l.studentName} (${l.code})`,
        link: `/leads/${l.id}`,
        at: l.expectedJoinDate,
      })),
    ].sort((a, b) => (a.at && b.at ? new Date(a.at).getTime() - new Date(b.at).getTime() : 0));

    // Nudge anyone still signing in with a password that shipped with the app. Every
    // device on the office Wi-Fi can reach this, so a guessable password is an open
    // door. Pinned to the top — it outranks a follow-up reminder.
    const me = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: { passwordHash: true },
    });
    const weakPassword = me ? await usesDefaultPassword(me.passwordHash) : false;
    if (weakPassword) {
      items.unshift({
        id: "sec-default-password",
        type: "SECURITY_WEAK_PASSWORD" as const,
        title: "Change your password",
        body: "You are still using a default password. Anyone on the office Wi-Fi could guess it.",
        link: "/settings",
        at: new Date(),
      });
    }

    res.json({
      count: items.length,
      groups: {
        overdueFollowUps: overdueFu.length,
        todayFollowUps: todayFu.length,
        newLeads: newLeads.length,
        pendingPayments: pendingPayments.length,
        upcomingAdmissions: upcomingAdmissions.length,
        weakPassword: weakPassword ? 1 : 0,
      },
      items,
    });
  })
);
