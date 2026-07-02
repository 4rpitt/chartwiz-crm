import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { prisma } from "../../config/prisma.js";
import { getPageParams, paginated } from "../../utils/pagination.js";

export const auditRouter = Router();
auditRouter.use(authenticate, requireRole("ADMIN"));

/** Admin-only audit trail: who created/deleted/converted what, and logins. */
auditRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = getPageParams(req.query);
    const where: Prisma.AuditLogWhereInput = {};
    if (req.query.userId) where.userId = String(req.query.userId);
    if (req.query.action) where.action = String(req.query.action);
    if (req.query.entity) where.entity = String(req.query.entity);
    if (req.query.search) {
      const s = String(req.query.search);
      where.OR = [{ label: { contains: s } }, { userName: { contains: s } }, { entity: { contains: s } }];
    }
    if (req.query.dateFrom || req.query.dateTo) {
      where.createdAt = {};
      if (req.query.dateFrom) where.createdAt.gte = new Date(String(req.query.dateFrom));
      if (req.query.dateTo) {
        const to = new Date(String(req.query.dateTo));
        to.setHours(23, 59, 59, 999);
        where.createdAt.lte = to;
      }
    }

    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { id: true, name: true, avatarColor: true, role: true } } },
        orderBy: { createdAt: "desc" },
        skip: page.skip,
        take: page.take,
      }),
      prisma.auditLog.count({ where }),
    ]);
    res.json(paginated(rows.map((r) => ({ ...r, meta: r.meta ? JSON.parse(r.meta) : null })), total, page));
  })
);
