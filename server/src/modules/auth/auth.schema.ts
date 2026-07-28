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

/**
 * Changing your own sign-in details. Either field may be sent alone, so the admin can
 * move to a new email address without also having to pick a new password.
 * The current password is always required — this changes how someone signs in.
 */
export const changeLoginSchema = z
  .object({
    currentPassword: z.string().min(1),
    newEmail: z.string().trim().toLowerCase().email("Enter a valid email address").optional(),
    newPassword: strongPassword.optional(),
  })
  .refine((v) => v.newEmail !== undefined || v.newPassword !== undefined, {
    message: "Provide a new email, a new password, or both",
  });
