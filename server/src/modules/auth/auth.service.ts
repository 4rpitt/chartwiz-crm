import { prisma } from "../../config/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { signToken } from "../../lib/jwt.js";
import { BadRequest, Conflict, NotFound, Unauthorized } from "../../lib/errors.js";
import { logAudit } from "../../utils/audit.js";
import { checkTempPassword } from "../../lib/loginCode.js";
import type { JwtPayload } from "../../lib/jwt.js";
import type { z } from "zod";
import type {
  loginSchema,
  registerSchema,
  changePasswordSchema,
  changeLoginSchema,
} from "./auth.schema.js";

function publicUser(u: {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
  avatarColor: string;
  isActive: boolean;
  lastLoginAt: Date | null;
}) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone,
    avatarColor: u.avatarColor,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
  };
}

// In-memory brute-force guard: locks an email after too many wrong passwords.
// Resets on server restart, which is fine for a single-PC local deployment.
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000; // 15 minutes
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

export async function login(input: z.infer<typeof loginSchema>, clientIp?: string) {
  const email = input.email.toLowerCase();

  const rec = loginAttempts.get(email);
  if (rec && rec.lockedUntil > Date.now()) {
    const mins = Math.ceil((rec.lockedUntil - Date.now()) / 60000);
    throw Unauthorized(`Too many failed attempts. Please try again in ${mins} minute${mins === 1 ? "" : "s"}.`);
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user && user.isActive ? await verifyPassword(input.password, user.passwordHash) : false;
  if (!ok || !user) {
    // Record the failed attempt and lock the account after too many in a row.
    const cur = loginAttempts.get(email) ?? { count: 0, lockedUntil: 0 };
    cur.count += 1;
    if (cur.count >= MAX_ATTEMPTS) {
      cur.lockedUntil = Date.now() + LOCK_MS;
      cur.count = 0;
    }
    loginAttempts.set(email, cur);
    throw Unauthorized("Invalid credentials");
  }
  // The password is right — but if it is a one-time code from "Reset Password.bat" it
  // only counts here and now. Checked after the password so a wrong guess still looks
  // like any other wrong guess, and still trips the lockout above.
  const verdict = checkTempPassword(user.tempPasswordUntil, clientIp);
  if (verdict === "EXPIRED") {
    throw Unauthorized("That sign-in code has expired. Run Reset Password on the office computer again.");
  }
  if (verdict === "WRONG_MACHINE") {
    throw Unauthorized("That sign-in code only works on the office computer running ChartWiz.");
  }

  loginAttempts.delete(email); // successful login clears the counter

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  // Auto-mark today's attendance as present on login (don't override an admin's
  // manual entry for the day; only create if there isn't one yet).
  try {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // local YYYY-MM-DD
    const existing = await prisma.attendance.findUnique({ where: { userId_date: { userId: user.id, date: today } } });
    if (!existing) {
      await prisma.attendance.create({ data: { userId: user.id, date: today, status: "PRESENT", markedBy: "SYSTEM" } });
    }
  } catch {
    /* attendance is best-effort; never block login on it */
  }

  const payload: JwtPayload = { sub: user.id, role: user.role, name: user.name, email: user.email };
  await logAudit({ user: payload, action: "LOGIN", entity: "Auth", entityId: user.id, label: `${user.name} signed in` });
  const token = signToken(payload);
  return { token, user: publicUser(user) };
}

export async function register(input: z.infer<typeof registerSchema>, actor?: JwtPayload) {
  const email = input.email.toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const data = {
    name: input.name,
    passwordHash,
    role: input.role,
    phone: input.phone,
    avatarColor: input.avatarColor ?? "#6366f1",
    address: input.address ?? null,
    fatherName: input.fatherName ?? null,
    qualification: input.qualification ?? null,
  };

  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    // An active account with this email genuinely exists → block.
    if (exists.isActive) throw Conflict("A user with this email already exists");
    // A previously-deleted (deactivated) account holds this email. Reuse it with
    // the new details so the email can be re-added and their history stays linked.
    const revived = await prisma.user.update({ where: { id: exists.id }, data: { ...data, isActive: true } });
    await logAudit({ user: actor ?? null, action: "CREATE", entity: "User", entityId: revived.id, label: `${revived.name} (${revived.role})`, meta: { revived: true } });
    return publicUser(revived);
  }

  const user = await prisma.user.create({ data: { ...data, email } });
  await logAudit({ user: actor ?? null, action: "CREATE", entity: "User", entityId: user.id, label: `${user.name} (${user.role})` });
  return publicUser(user);
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFound("User not found");
  return publicUser(user);
}

/**
 * Changes the email and/or password of the signed-in user's OWN account.
 *
 * Scoped to the caller's own account by taking the id from the verified token, so
 * this cannot be pointed at anyone else. The current password is required because
 * this changes how the account signs in — an unattended, still-signed-in browser
 * must not be enough to take an account over.
 */
export async function changeLogin(actor: JwtPayload, input: z.infer<typeof changeLoginSchema>) {
  const userId = actor.sub;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFound("User not found");

  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) throw BadRequest("Current password is incorrect");

  const newEmail = input.newEmail && input.newEmail !== user.email ? input.newEmail : undefined;
  if (newEmail) {
    const taken = await prisma.user.findUnique({ where: { email: newEmail } });
    if (taken) throw Conflict("That email is already used by another account");
  }

  if (!newEmail && !input.newPassword) return { ok: true, email: user.email, changed: [] as string[] };

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(newEmail ? { email: newEmail } : {}),
      // Choosing a password ends any one-time code, so it cannot be reused later.
      ...(input.newPassword
        ? { passwordHash: await hashPassword(input.newPassword), tempPasswordUntil: null }
        : {}),
    },
  });

  const changed = [newEmail ? "email" : null, input.newPassword ? "password" : null].filter(
    Boolean
  ) as string[];

  await logAudit({
    user: actor,
    action: "UPDATE",
    entity: "User",
    entityId: userId,
    // Record which fields moved, never the values themselves.
    label: `Changed own sign-in ${changed.join(" and ")}`,
  });

  return { ok: true, email: updated.email, changed };
}

export async function changePassword(
  userId: string,
  input: z.infer<typeof changePasswordSchema>
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFound("User not found");
  const ok = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!ok) throw BadRequest("Current password is incorrect");
  await prisma.user.update({
    where: { id: userId },
    // Choosing a password ends any one-time code, so it cannot be reused later.
    data: { passwordHash: await hashPassword(input.newPassword), tempPasswordUntil: null },
  });
  return { ok: true };
}
