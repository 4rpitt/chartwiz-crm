import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { logAudit } from "../../utils/audit.js";
import { CAMPAIGN_PLATFORMS } from "../../lib/constants.js";

export const campaignsRouter = Router();
campaignsRouter.use(authenticate);

const schema = z.object({
  name: z.string().min(1),
  adSet: z.string().optional().nullable(),
  adName: z.string().optional().nullable(),
  platform: z.enum(CAMPAIGN_PLATFORMS).default("META"),
  budget: z.coerce.number().min(0).default(0),
  costPerLead: z.coerce.number().min(0).default(0),
  externalId: z.string().optional().nullable(),
  isActive: z.boolean().default(true),
  startDate: z.union([z.string(), z.date()]).optional().nullable(),
  endDate: z.union([z.string(), z.date()]).optional().nullable(),
});

/** Computes per-campaign performance: leads, admissions, revenue, ROI. */
async function withPerformance(campaign: { id: string; budget: number; costPerLead: number; [k: string]: unknown }) {
  const leads = await prisma.lead.findMany({
    where: { campaignId: campaign.id },
    select: { id: true, status: true, admission: { select: { netFee: true } } },
  });
  const totalLeads = leads.length;
  const admissions = leads.filter((l) => l.admission).length;
  const revenue = leads.reduce((sum, l) => sum + (l.admission?.netFee ?? 0), 0);
  const spend = campaign.budget || campaign.costPerLead * totalLeads;
  const roi = spend > 0 ? ((revenue - spend) / spend) * 100 : 0;
  const conversion = totalLeads > 0 ? (admissions / totalLeads) * 100 : 0;
  return { ...campaign, totalLeads, admissions, revenue, spend, roi, conversion };
}

campaignsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    // Hide archived (deleted) campaigns unless explicitly requested.
    const where = req.query.includeInactive === "true" ? {} : { isActive: true };
    const campaigns = await prisma.campaign.findMany({ where, orderBy: { createdAt: "desc" } });
    res.json(await Promise.all(campaigns.map(withPerformance)));
  })
);

campaignsRouter.get(
  "/:id",
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const c = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    if (!c) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Campaign not found" } });
    res.json(await withPerformance(c));
  })
);

campaignsRouter.post(
  "/",
  requireRole("ADMIN"),
  validate({ body: schema }),
  asyncHandler(async (req, res) => {
    const data = {
      ...req.body,
      startDate: req.body.startDate ? new Date(req.body.startDate) : null,
      endDate: req.body.endDate ? new Date(req.body.endDate) : null,
    };
    const campaign = await prisma.campaign.create({ data });
    await logAudit({ user: req.user!, action: "CREATE", entity: "Campaign", entityId: campaign.id, label: campaign.name });
    res.status(201).json(campaign);
  })
);

campaignsRouter.patch(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId, body: schema.partial() }),
  asyncHandler(async (req, res) => {
    const data: Record<string, unknown> = { ...req.body };
    if (req.body.startDate !== undefined) data.startDate = req.body.startDate ? new Date(req.body.startDate) : null;
    if (req.body.endDate !== undefined) data.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    res.json(await prisma.campaign.update({ where: { id: req.params.id }, data }));
  })
);

campaignsRouter.delete(
  "/:id",
  requireRole("ADMIN"),
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.campaign.findUnique({ where: { id: req.params.id } });
    const leadCount = await prisma.lead.count({ where: { campaignId: req.params.id } });
    if (leadCount > 0) {
      // Keep attribution on existing leads → archive instead of deleting.
      await prisma.campaign.update({ where: { id: req.params.id }, data: { isActive: false } });
      await logAudit({ user: req.user!, action: "DELETE", entity: "Campaign", entityId: req.params.id, label: existing?.name ?? req.params.id, meta: { archived: true, linked: leadCount } });
      return res.json({ archived: true, linked: leadCount });
    }
    await prisma.campaign.delete({ where: { id: req.params.id } });
    await logAudit({ user: req.user!, action: "DELETE", entity: "Campaign", entityId: req.params.id, label: existing?.name ?? req.params.id });
    res.json({ deleted: true });
  })
);
