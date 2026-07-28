import type { Request, Response, NextFunction } from "express";
import { verifyToken, type JwtPayload } from "../lib/jwt.js";
import { Unauthorized } from "../lib/errors.js";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

// Cached default admin used in single-user (AUTH_DISABLED) desktop mode.
let defaultUser: JwtPayload | null = null;
async function getDefaultUser(): Promise<JwtPayload | null> {
  if (defaultUser) return defaultUser;
  const admin =
    (await prisma.user.findFirst({ where: { role: "ADMIN", isActive: true } })) ??
    (await prisma.user.findFirst({ where: { isActive: true } }));
  if (!admin) return null;
  defaultUser = { sub: admin.id, role: admin.role, name: admin.name, email: admin.email };
  return defaultUser;
}

/** Requires a valid Bearer token; attaches the decoded user to req.user.
 *  In AUTH_DISABLED (desktop) mode it auto-injects the admin user — no login needed. */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  if (env.AUTH_DISABLED) {
    const user = await getDefaultUser();
    if (!user) return next(Unauthorized("No user configured. Run database seed."));
    req.user = user;
    return next();
  }

  const header = req.headers.authorization;
  const token =
    header?.startsWith("Bearer ") ? header.slice(7) : (req.cookies?.token as string | undefined);
  if (!token) return next(Unauthorized("Authentication token missing"));

  let claims: JwtPayload;
  try {
    claims = verifyToken(token);
  } catch {
    return next(Unauthorized("Invalid or expired token"));
  }

  // A valid signature only proves we issued the token — not that this person is still
  // allowed in. Removing a staff member sets isActive=false, so without this check they
  // would keep full access from their own device until the token expired (up to
  // JWT_EXPIRES_IN, currently 7 days). Re-reading the account also makes a role change
  // take effect on the next request rather than a week later.
  const account = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: { id: true, role: true, name: true, email: true, isActive: true },
  });
  if (!account || !account.isActive) {
    return next(Unauthorized("This account no longer has access. Ask the admin to re-enable it."));
  }

  // The database is the authority on role/name/email, not the token.
  req.user = { sub: account.id, role: account.role, name: account.name, email: account.email };
  next();
}
