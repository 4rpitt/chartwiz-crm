import { z } from "zod";
import { ROLES } from "../../lib/constants.js";

export const loginSchema = z.object({
  // Trim + lowercase so phone keyboards (auto-caps / stray spaces) still match.
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1),
});

export const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6),
  role: z.enum(ROLES).default("COUNSELOR"),
  phone: z.string().optional(),
  avatarColor: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
});
