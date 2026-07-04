import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import * as service from "./backup.service.js";
import { BadRequest } from "../../lib/errors.js";

export const backupRouter = Router();
backupRouter.use(authenticate, requireRole("ADMIN"));

backupRouter.get(
  "/",
  asyncHandler(async (_req, res) => res.json(service.listBackups()))
);

backupRouter.post(
  "/",
  asyncHandler(async (_req, res) => res.status(201).json(await service.createBackup("manual")))
);

backupRouter.get(
  "/:name/download",
  asyncHandler(async (req, res) => {
    const path = service.backupFilePath(req.params.name);
    res.download(path);
  })
);

backupRouter.post(
  "/restore",
  validate({ body: z.object({ name: z.string().min(1) }) }),
  asyncHandler(async (req, res) => {
    try {
      await service.restoreBackup(req.body.name);
    } catch (e) {
      throw BadRequest(e instanceof Error ? e.message : "Restore failed");
    }
    res.json({ ok: true, message: "Database restored. Please restart the server for changes to fully apply." });
  })
);

backupRouter.delete(
  "/:name",
  asyncHandler(async (req, res) => {
    service.deleteBackup(req.params.name);
    res.json({ ok: true });
  })
);
