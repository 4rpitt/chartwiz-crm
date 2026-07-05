import { z } from "zod";
import { ROLES } from "../../lib/constants.js";

/** Reusable strong-password rule: 8+ chars with at least one letter and one number. */
export const strongPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Za-z]/, "Password must include a letter")
  .regex(/[0-9]/, "Password must include a number");

export const loginSchema = z.object({
  // Trim + lowercase so phone keyboards (auto-caps / stray spaces) still match.
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1),
});

export const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: strongPassword,
  role: z.enum(ROLES).default("COUNSELOR"),
  phone: z.string().optional(),
  avatarColor: z.string().optional(),
  address: z.string().optional().nullable(),
  fatherName: z.string().optional().nullable(),
  qualification: z.string().optional().nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: strongPassword,
});
