import type { Request, Response } from "express";
import * as service from "./leads.service.js";
import { getQuery } from "../../middleware/validate.js";

export async function list(req: Request, res: Response) {
  res.json(await service.listLeads(req.user!, getQuery(req)));
}
export async function kanban(req: Request, res: Response) {
  res.json(await service.kanban(req.user!, getQuery(req)));
}
export async function getOne(req: Request, res: Response) {
  res.json(await service.getLead(req.user!, req.params.id));
}
export async function timeline(req: Request, res: Response) {
  res.json(await service.getTimeline(req.params.id));
}
export async function create(req: Request, res: Response) {
  res.status(201).json(await service.createLead(req.user!, req.body));
}
export async function update(req: Request, res: Response) {
  res.json(await service.updateLead(req.user!, req.params.id, req.body));
}
export async function changeStage(req: Request, res: Response) {
  res.json(await service.changeStage(req.user!, req.params.id, req.body.stage));
}
export async function assign(req: Request, res: Response) {
  res.json(await service.assignLead(req.user!, req.params.id, req.body.assignedToId));
}
export async function logCall(req: Request, res: Response) {
  res.json(await service.logTouch(req.user!, req.params.id, "PHONE_CALL"));
}
export async function logWhatsapp(req: Request, res: Response) {
  res.json(await service.logTouch(req.user!, req.params.id, "WHATSAPP_OPENED"));
}
export async function remove(req: Request, res: Response) {
  res.json(await service.deleteLead(req.user!, req.params.id));
}
export async function bulkImport(req: Request, res: Response) {
  res.json(await service.bulkImport(req.user!, req.body.rows, req.body.skipDuplicates));
}
