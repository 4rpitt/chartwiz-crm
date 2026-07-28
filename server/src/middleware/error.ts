import type { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { AppError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res
      .status(err.statusCode)
      .json({ error: { code: err.code, message: err.message, details: err.details } });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = (err.meta?.target as string[] | undefined)?.join(", ") ?? "field";
      return res
        .status(409)
        .json({ error: { code: "CONFLICT", message: `Duplicate value for ${target}` } });
    }
    if (err.code === "P2025") {
      return res
        .status(404)
        .json({ error: { code: "NOT_FOUND", message: "Record not found" } });
    }
    if (err.code === "P2003") {
      return res
        .status(400)
        .json({ error: { code: "BAD_REQUEST", message: "Related record does not exist" } });
    }
  }

  logger.error(err);
  // Fail safe: only an explicit development run reveals internals. Anything else —
  // including an unset NODE_ENV — gets the generic message, so a misconfigured install
  // never leaks schema names, file paths or query internals to the LAN.
  const isDev = process.env.NODE_ENV === "development";
  const message = isDev
    ? err instanceof Error
      ? err.message
      : "Unknown error"
    : "Internal server error";
  res.status(500).json({ error: { code: "INTERNAL", message } });
}
