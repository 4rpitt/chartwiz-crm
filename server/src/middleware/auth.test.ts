import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

// The middleware is tested in isolation: the point is how it behaves when the
// database misbehaves, not what the database contains.
vi.mock("../config/env.js", () => ({ env: { AUTH_DISABLED: false } }));
vi.mock("../lib/jwt.js", () => ({
  verifyToken: () => ({ sub: "u1", role: "ADMIN", name: "Admin", email: "admin@example.com" }),
}));
vi.mock("../config/prisma.js", () => ({
  prisma: { user: { findUnique: vi.fn(), findFirst: vi.fn() } },
}));

const { authenticate } = await import("./auth.js");
const { prisma } = await import("../config/prisma.js");
const findUnique = prisma.user.findUnique as unknown as ReturnType<typeof vi.fn>;

const request = () => ({ headers: { authorization: "Bearer token" }, cookies: {} }) as unknown as Request;

/** Resolves with whatever the middleware hands to next() — an error, or undefined on success. */
const run = (req: Request): Promise<unknown> =>
  new Promise((resolve) => {
    authenticate(req, {} as Response, resolve as never);
  });

describe("authenticate", () => {
  // Braces matter: mockReset() returns the mock, and vitest calls a value returned
  // from a hook as its teardown — which would invoke the mock after every test.
  beforeEach(() => {
    findUnique.mockReset();
  });

  it("hands a database failure to the error handler instead of crashing the process", async () => {
    // Regression: this middleware runs on every request and reads the database. While
    // it was a bare async function, Express 4 left the rejection unhandled and Node
    // killed the server, taking the whole CRM offline over one transient SQLite error.
    findUnique.mockImplementation(() => Promise.reject(new Error("disk I/O error")));

    const err = await run(request());

    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain("disk I/O error");
  });

  it("rejects a token whose account has been removed", async () => {
    findUnique.mockResolvedValue({ id: "u1", role: "ADMIN", name: "Admin", email: "admin@example.com", isActive: false });

    const err = await run(request());

    expect(err).toBeTruthy();
  });

  it("trusts the database, not the token, for role and name", async () => {
    findUnique.mockResolvedValue({ id: "u1", role: "COUNSELOR", name: "Renamed", email: "new@example.com", isActive: true });
    const req = request();

    const err = await run(req);

    expect(err).toBeUndefined();
    expect(req.user).toEqual({ sub: "u1", role: "COUNSELOR", name: "Renamed", email: "new@example.com" });
  });
});
