export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code = "ERROR", details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const BadRequest = (msg: string, details?: unknown) =>
  new AppError(400, msg, "BAD_REQUEST", details);
export const Unauthorized = (msg = "Unauthorized") => new AppError(401, msg, "UNAUTHORIZED");
export const Forbidden = (msg = "Forbidden") => new AppError(403, msg, "FORBIDDEN");
export const NotFound = (msg = "Not found") => new AppError(404, msg, "NOT_FOUND");
export const Conflict = (msg: string, details?: unknown) =>
  new AppError(409, msg, "CONFLICT", details);
