import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { authLimiter } from "../../middleware/rateLimit.js";
import {
  loginSchema,
  registerSchema,
  changePasswordSchema,
  changeLoginSchema,
} from "./auth.schema.js";
import * as ctrl from "./auth.controller.js";

export const authRouter = Router();

authRouter.post("/login", authLimiter, validate({ body: loginSchema }), asyncHandler(ctrl.login));
authRouter.get("/me", authenticate, asyncHandler(ctrl.me));
authRouter.post(
  "/change-password",
  authenticate,
  requireRole("ADMIN"),
  validate({ body: changePasswordSchema }),
  asyncHandler(ctrl.changePassword)
);
// Change your OWN sign-in email and/or password. Open to every signed-in role —
// the account is taken from the verified token, so nobody can target someone else.
// Rate limited like login: it accepts a password and must not be brute-forceable.
authRouter.post(
  "/change-login",
  authLimiter,
  authenticate,
  validate({ body: changeLoginSchema }),
  asyncHandler(ctrl.changeLogin)
);
// Admin-only: create new staff accounts
authRouter.post(
  "/register",
  authenticate,
  requireRole("ADMIN"),
  validate({ body: registerSchema }),
  asyncHandler(ctrl.register)
);
