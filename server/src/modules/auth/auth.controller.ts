import type { Request, Response } from "express";
import * as service from "./auth.service.js";

export async function login(req: Request, res: Response) {
  // req.ip decides whether a one-time sign-in code is allowed — codes work only from
  // the PC running ChartWiz, not from staff devices on the same Wi-Fi.
  const result = await service.login(req.body, req.ip);
  res.json(result);
}

export async function register(req: Request, res: Response) {
  const user = await service.register(req.body, req.user);
  res.status(201).json(user);
}

export async function me(req: Request, res: Response) {
  const user = await service.me(req.user!.sub);
  res.json(user);
}

export async function changePassword(req: Request, res: Response) {
  const result = await service.changePassword(req.user!.sub, req.body);
  res.json(result);
}

export async function changeLogin(req: Request, res: Response) {
  const result = await service.changeLogin(req.user!, req.body);
  res.json(result);
}
