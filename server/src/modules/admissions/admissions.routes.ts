import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { PAYMENT_MODES } from "../../lib/constants.js";
import * as service from "./admissions.service.js";

export const admissionsRouter = Router();
admissionsRouter.use(authenticate);

const convertSchema = z.object({
  leadId: z.string(),
  courseId: z.string(),
  batch: z.string().optional().nullable(),
  admissionDate: z.union([z.string(), z.date()]).optional().nullable(),
  totalFee: z.coerce.number().min(0),
  discount: z.coerce.number().min(0).default(0),
  paymentMode: z.enum(PAYMENT_MODES).default("CASH"),
  notes: z.string().optional().nullable(),
  initialPayment: z.coerce.number().min(0).optional(),
  aadhaarSubmitted: z.boolean().optional(),
});

admissionsRouter.get("/", asyncHandler(async (req, res) => res.json(await service.listAdmissions(req.query))));
admissionsRouter.get("/:id", validate({ params: zId }), asyncHandler(async (req, res) => res.json(await service.getAdmission(req.params.id))));

admissionsRouter.post(
  "/convert",
  requireRole("ADMIN", "RECEPTION", "COUNSELOR"),
  validate({ body: convertSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.convertLead(req.user!, req.body));
  })
);
