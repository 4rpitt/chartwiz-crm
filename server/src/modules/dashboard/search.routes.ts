import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { prisma } from "../../config/prisma.js";

export const searchRouter = Router();
searchRouter.use(authenticate);

/** Global search across leads, students, campaigns, and courses. */
searchRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? "").trim();
    if (q.length < 2) return res.json({ leads: [], students: [], campaigns: [], courses: [] });

    const leadScope = req.user!.role === "COUNSELOR" ? { assignedToId: req.user!.sub } : {};

    const [leads, students, campaigns, courses] = await Promise.all([
      prisma.lead.findMany({
        where: {
          ...leadScope,
          OR: [
            { studentName: { contains: q } },
            { parentName: { contains: q } },
            { phone: { contains: q } },
            { code: { contains: q } },
            { email: { contains: q } },
            { city: { contains: q } },
          ],
        },
        select: { id: true, code: true, studentName: true, phone: true, stage: true, status: true },
        take: 8,
      }),
      prisma.student.findMany({
        where: { OR: [{ name: { contains: q } }, { phone: { contains: q } }, { rollNo: { contains: q } }] },
        select: { id: true, name: true, rollNo: true, phone: true },
        take: 6,
      }),
      prisma.campaign.findMany({
        where: { OR: [{ name: { contains: q } }, { adSet: { contains: q } }, { adName: { contains: q } }] },
        select: { id: true, name: true, platform: true },
        take: 5,
      }),
      prisma.course.findMany({
        where: { name: { contains: q } },
        select: { id: true, name: true, color: true },
        take: 5,
      }),
    ]);

    res.json({ leads, students, campaigns, courses });
  })
);
