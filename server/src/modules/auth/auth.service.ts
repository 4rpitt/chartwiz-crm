import { prisma } from "../../config/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { signToken } from "../../lib/jwt.js";
import { BadRequest, Conflict, NotFound, Unauthorized } from "../../lib/errors.js";
import { logAudit } from "../../utils/audit.js";
import type { JwtPayload } from "../../lib/jwt.js";
import type { z } from "zod";
import type { loginSchema, registerSchema, changePasswordSchema } from "./auth.schema.js";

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

export async function login(input: z.infer<typeof loginSchema>) {
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (!user || !user.isActive) throw Unauthorized("Invalid credentials");
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) throw Unauthorized("Invalid credentials");

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  const payload: JwtPayload = { sub: user.id, role: user.role, name: user.name, email: user.email };
  await logAudit({ user: payload, action: "LOGIN", entity: "Auth", entityId: user.id, label: `${user.name} signed in` });
  const token = signToken(payload);
  return { token, user: publicUser(user) };
}

export async function register(input: z.infer<typeof registerSchema>, actor?: JwtPayload) {
  const exists = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (exists) throw Conflict("A user with this email already exists");
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: await hashPassword(input.password),
      role: input.role,
      phone: input.phone,
      avatarColor: input.avatarColor ?? "#6366f1",
    },
  });
  await logAudit({ user: actor ?? null, action: "CREATE", entity: "User", entityId: user.id, label: `${user.name} (${user.role})` });
  return publicUser(user);
}

export async function me(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFound("User not found");
  return publicUser(user);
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
    data: { passwordHash: await hashPassword(input.newPassword) },
  });
  return { ok: true };
}
