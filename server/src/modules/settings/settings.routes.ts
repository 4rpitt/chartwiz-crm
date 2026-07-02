import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { prisma } from "../../config/prisma.js";

export const settingsRouter = Router();
settingsRouter.use(authenticate);

/** Returns all settings as a flat key→value object (values JSON-decoded). */
settingsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const rows = await prisma.setting.findMany();
    const out: Record<string, unknown> = {};
    for (const r of rows) {
      try {
        out[r.key] = JSON.parse(r.value);
      } catch {
        out[r.key] = r.value;
      }
    }
    res.json(out);
  })
);

/** Bulk upsert of settings (admin only). Body is a flat object. */
settingsRouter.put(
  "/",
  requireRole("ADMIN"),
  validate({ body: z.record(z.string(), z.any()) }),
  asyncHandler(async (req, res) => {
    const entries = Object.entries(req.body as Record<string, unknown>);
    for (const [key, value] of entries) {
      await prisma.setting.upsert({
        where: { key },
        update: { value: JSON.stringify(value) },
        create: { key, value: JSON.stringify(value) },
      });
    }
    res.json({ ok: true, updated: entries.length });
  })
);
