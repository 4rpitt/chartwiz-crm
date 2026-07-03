import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { authLimiter } from "../../middleware/rateLimit.js";
import { loginSchema, registerSchema, changePasswordSchema } from "./auth.schema.js";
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
// Admin-only: create new staff accounts
authRouter.post(
  "/register",
  authenticate,
  requireRole("ADMIN"),
  validate({ body: registerSchema }),
  asyncHandler(ctrl.register)
);
