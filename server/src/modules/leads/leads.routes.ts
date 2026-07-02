import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import * as ctrl from "./leads.controller.js";
import {
  createLeadSchema,
  updateLeadSchema,
  changeStageSchema,
  assignLeadSchema,
  listLeadsQuery,
  bulkImportSchema,
} from "./leads.schema.js";

export const leadsRouter = Router();
leadsRouter.use(authenticate);

leadsRouter.get("/", validate({ query: listLeadsQuery }), asyncHandler(ctrl.list));
leadsRouter.get("/kanban", validate({ query: listLeadsQuery }), asyncHandler(ctrl.kanban));
leadsRouter.post("/", validate({ body: createLeadSchema }), asyncHandler(ctrl.create));
leadsRouter.post(
  "/import",
  validate({ body: bulkImportSchema }),
  asyncHandler(ctrl.bulkImport)
);

leadsRouter.get("/:id", validate({ params: zId }), asyncHandler(ctrl.getOne));
leadsRouter.get("/:id/timeline", validate({ params: zId }), asyncHandler(ctrl.timeline));
leadsRouter.patch(
  "/:id",
  validate({ params: zId, body: updateLeadSchema }),
  asyncHandler(ctrl.update)
);
leadsRouter.patch(
  "/:id/stage",
  validate({ params: zId, body: changeStageSchema }),
  asyncHandler(ctrl.changeStage)
);
leadsRouter.patch(
  "/:id/assign",
  validate({ params: zId, body: assignLeadSchema }),
  asyncHandler(ctrl.assign)
);
leadsRouter.post("/:id/log-call", validate({ params: zId }), asyncHandler(ctrl.logCall));
leadsRouter.post("/:id/log-whatsapp", validate({ params: zId }), asyncHandler(ctrl.logWhatsapp));
leadsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(ctrl.remove)
);
