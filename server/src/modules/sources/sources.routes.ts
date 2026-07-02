import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";

export const sourcesRouter = Router();
sourcesRouter.use(authenticate);

const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const schema = z.object({
  name: z.string().min(1),
  color: z.string().default("#64748b"),
  icon: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
});

sourcesRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(
      await prisma.leadSource.findMany({
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: { _count: { select: { leads: true } } },
      })
    );
  })
);

sourcesRouter.post(
  "/",
  requireRole("ADMIN"),
  validate({ body: schema }),
  asyncHandler(async (req, res) => {
    const count = await prisma.leadSource.count();
    res.status(201).json(
      await prisma.leadSource.create({
        data: { ...req.body, slug: slugify(req.body.name), sortOrder: count },
      })
    );
  })
);

sourcesRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId, body: schema.partial() }),
  asyncHandler(async (req, res) => {
    res.json(await prisma.leadSource.update({ where: { id: req.params.id }, data: req.body }));
  })
);

sourcesRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const src = await prisma.leadSource.findUnique({ where: { id: req.params.id } });
    if (src?.isSystem) {
      return res.status(400).json({ error: { code: "BAD_REQUEST", message: "System sources cannot be deleted" } });
    }
    res.json(await prisma.leadSource.update({ where: { id: req.params.id }, data: { isActive: false } }));
  })
);
