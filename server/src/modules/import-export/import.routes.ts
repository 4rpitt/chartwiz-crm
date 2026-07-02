import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { prisma } from "../../config/prisma.js";

export const importRouter = Router();
importRouter.use(authenticate);

/** Given a list of phones, returns the subset that already exist (for import preview). */
importRouter.post(
  "/check-duplicates",
  validate({ body: z.object({ phones: z.array(z.string()) }) }),
  asyncHandler(async (req, res) => {
    const phones: string[] = [
      ...new Set((req.body.phones as string[]).map((p) => p.trim()).filter(Boolean)),
    ];
    const existing = await prisma.lead.findMany({
      where: { phone: { in: phones } },
      select: { phone: true, code: true, studentName: true },
    });
    res.json({ duplicates: existing, duplicatePhones: existing.map((e) => e.phone) });
  })
);
