/**
 * Shared by the two admin-recovery scripts: reset-admin (for whoever maintains the
 * install) and login-code (the sign-in code "Reset Password.bat" hands the owner).
 *
 * Kept out of the scripts so the rule about refusing to guess between admins lives in
 * one place — a recovery tool that picks the wrong account locks out someone who was
 * fine, and that is worse than doing nothing.
 */
import { prisma } from "../config/prisma.js";
import { hashPassword } from "./password.js";
import { writeCredentials } from "./ensureSchema.js";

/**
 * Thrown with a message meant to be printed straight to the person running the tool.
 *
 * `kind` lets a caller react rather than just print: "Reset Password.bat" turns
 * AMBIGUOUS into a "which account?" prompt, so the owner is only ever asked that
 * question on the installs where it genuinely cannot be answered for him.
 */
export type ResetErrorKind = "AMBIGUOUS" | "NOT_FOUND" | "WEAK_PASSWORD";

export class ResetError extends Error {
  constructor(
    message: string,
    readonly kind: ResetErrorKind
  ) {
    super(message);
  }
}

/** Mirrors strongPassword in auth.schema.ts, so a password set here is one the app accepts later. */
export function checkPassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password)) return "Password must include a letter.";
  if (!/[0-9]/.test(password)) return "Password must include a number.";
  return null;
}

/**
 * Points the single admin account at a new password.
 *
 * `email` is only needed when the install has more than one admin; without it the
 * sole admin is found automatically, which is the whole point of these tools.
 */
export async function resetAdminPassword(
  password: string,
  email?: string
): Promise<{ name: string; email: string }> {
  const problem = checkPassword(password);
  if (problem) throw new ResetError(problem, "WEAK_PASSWORD");

  const admin = await findSoleAdmin(email);
  // A password chosen by a person is not a one-time code, so any live code dies here.
  // Written raw so this still works where the build is behind — see writeCredentials.
  await writeCredentials(admin.id, await hashPassword(password), null);
  return { name: admin.name, email: admin.email };
}

/**
 * The one admin account to act on, or a ResetError explaining why that is not decidable.
 * Shared by every recovery tool so they all refuse to guess in the same way.
 */
export async function findSoleAdmin(email?: string): Promise<{ id: string; name: string; email: string }> {
  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", ...(email ? { email } : {}) },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  if (admins.length === 0) {
    const all = await prisma.user.findMany({ select: { email: true, role: true } });
    const known = all.map((u) => `  ${u.email}  (${u.role})`).join("\n");
    throw new ResetError(
      (email ? `No admin account with email "${email}".` : "No admin account exists.") +
        `\nKnown accounts:\n${known}`,
      "NOT_FOUND"
    );
  }

  if (admins.length > 1) {
    const list = admins.map((u) => `  --email ${u.email}   (${u.name})`).join("\n");
    throw new ResetError(
      `There is more than one admin. Re-run naming the one to reset:\n${list}`,
      "AMBIGUOUS"
    );
  }

  return admins[0];
}
