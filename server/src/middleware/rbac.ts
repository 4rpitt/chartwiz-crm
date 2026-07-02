import type { Request, Response, NextFunction } from "express";
import { Forbidden, Unauthorized } from "../lib/errors.js";
import type { Role } from "../lib/constants.js";

/** Restricts a route to the given roles. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(Unauthorized());
    if (!roles.includes(req.user.role as Role)) {
      return next(Forbidden("You do not have permission to perform this action"));
    }
    next();
  };
}

export const isAdmin = (req: Request) => req.user?.role === "ADMIN";

/**
 * For list/detail endpoints, counselors are scoped to their own leads.
 * Returns a Prisma `where` fragment to merge into queries.
 */
export function ownershipFilter(req: Request): Record<string, unknown> {
  if (!req.user) return { id: "__none__" };
  if (req.user.role === "ADMIN" || req.user.role === "RECEPTION") return {};
  return { assignedToId: req.user.sub };
}
