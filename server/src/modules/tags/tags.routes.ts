import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { prisma } from "../../config/prisma.js";

export const tagsRouter = Router();
tagsRouter.use(authenticate);

tagsRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(
      await prisma.tag.findMany({
        orderBy: { name: "asc" },
        include: { _count: { select: { leads: true } } },
      })
    );
  })
);

tagsRouter.post(
  "/",
  validate({ body: z.object({ name: z.string().min(1), color: z.string().optional() }) }),
  asyncHandler(async (req, res) => {
    const tag = await prisma.tag.upsert({
      where: { name: req.body.name },
      update: { color: req.body.color },
      create: { name: req.body.name, color: req.body.color ?? "#64748b" },
    });
    res.status(201).json(tag);
  })
);
