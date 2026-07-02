import { z } from "zod";

/** zod enum from a readonly string tuple constant. */
export const zEnum = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values);

/** Optional nullable string that trims and converts "" → null. */
export const zOptionalString = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v === "" || v === undefined ? null : v));

/** Coerce to a Date, accepting ISO strings; optional/nullable. */
export const zOptionalDate = z
  .union([z.string(), z.date()])
  .optional()
  .nullable()
  .transform((v) => (v ? new Date(v) : null));

export const zId = z.object({ id: z.string().min(1) });

export const zListQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
  search: z.string().trim().optional(),
  sortBy: z.string().optional(),
  sortDir: z.enum(["asc", "desc"]).optional(),
});
