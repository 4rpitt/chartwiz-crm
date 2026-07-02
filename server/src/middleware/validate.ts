import type { Request, Response, NextFunction } from "express";
import { ZodError, type ZodTypeAny } from "zod";
import { BadRequest } from "../lib/errors.js";

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/** Validates and coerces request parts with Zod. Replaces req.* with parsed output. */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) {
        // Express 4 req.query is read-only-ish; store parsed copy.
        (req as Request & { validatedQuery?: unknown }).validatedQuery = schemas.query.parse(
          req.query
        );
      }
      if (schemas.body) req.body = schemas.body.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          BadRequest(
            "Validation failed",
            err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
          )
        );
      }
      next(err);
    }
  };
}

/** Reads the validated query set by `validate`, falling back to raw query. */
export function getQuery<T = Record<string, unknown>>(req: Request): T {
  return ((req as Request & { validatedQuery?: unknown }).validatedQuery ?? req.query) as T;
}
