/**
 * Exercised against a real SQLite file rather than a mocked Prisma client: the bug this
 * guards against was a genuine mismatch between the schema and the database on disk,
 * and a mock that answers whatever it is told would have reported success right through
 * it. The repair is only worth anything if it survives contact with SQLite.
 */
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chartwiz-schema-"));
const file = path.join(dir, "test.db");

/** Stands in for the Prisma client, running the same SQL against a real SQLite file. */
const db = () => new DatabaseSync(file);

const prisma = {
  $queryRawUnsafe: vi.fn(async (sql: string) => {
    const h = db();
    try {
      return h.prepare(sql).all() as unknown[];
    } finally {
      h.close();
    }
  }),
  $executeRawUnsafe: vi.fn(async (sql: string) => {
    const h = db();
    try {
      h.exec(sql);
      return 0;
    } finally {
      h.close();
    }
  }),
};

vi.mock("../config/prisma.js", () => ({ prisma }));
vi.mock("./logger.js", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const { ensureAuthColumns, columnsOf } = await import("./ensureSchema.js");

/** The User table as it stood before sign-in codes existed — no tempPasswordUntil. */
function createOldUserTable() {
  const h = db();
  h.exec(`CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'COUNSELOR'
  )`);
  h.exec(`INSERT INTO "User" VALUES ('u1', 'Owner', 'owner@example.com', 'hash', 'ADMIN')`);
  h.close();
}

beforeEach(() => {
  fs.rmSync(file, { force: true });
});

afterAll(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("ensureAuthColumns", () => {
  it("adds the sign-in code columns when the database predates them", async () => {
    createOldUserTable();
    expect(await columnsOf("User")).not.toContain("tempPasswordUntil");

    expect(await ensureAuthColumns()).toEqual([
      "User.tempPasswordUntil",
      "User.tempPasswordHash",
    ]);
    const cols = await columnsOf("User");
    expect(cols).toContain("tempPasswordUntil");
    expect(cols).toContain("tempPasswordHash");
  });

  it("adds only what is actually missing", async () => {
    createOldUserTable();
    const h = db();
    h.exec(`ALTER TABLE "User" ADD COLUMN "tempPasswordUntil" DATETIME`);
    h.close();

    expect(await ensureAuthColumns()).toEqual(["User.tempPasswordHash"]);
  });

  it("keeps every existing row and its data", async () => {
    createOldUserTable();
    await ensureAuthColumns();

    const h = db();
    const rows = h.prepare(`SELECT * FROM "User"`).all() as Array<Record<string, unknown>>;
    h.close();

    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("owner@example.com");
    expect(rows[0].passwordHash).toBe("hash");
    // Nullable: an account that never used a sign-in code simply has no deadline.
    expect(rows[0].tempPasswordUntil).toBe(null);
    expect(rows[0].tempPasswordHash).toBe(null);
  });

  it("does nothing on a database that is already correct", async () => {
    createOldUserTable();
    await ensureAuthColumns();

    // Called on every start and by every recovery script, so a second run has to be
    // a no-op rather than an error about a duplicate column.
    expect(await ensureAuthColumns()).toEqual([]);
  });

  it("leaves an uninitialised database to db:init instead of half-building it", async () => {
    // No User table at all. Inventing one here would hide a broken install behind a
    // table with no rows, which looks like everyone's data disappeared.
    expect(await columnsOf("User")).toBe(null);
    expect(await ensureAuthColumns()).toEqual([]);
    expect(await columnsOf("User")).toBe(null);
  });
});
