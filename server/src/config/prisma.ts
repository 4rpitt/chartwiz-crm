import { PrismaClient } from "@prisma/client";
import { logger } from "../lib/logger.js";

// Singleton Prisma client. Enables SQLite WAL mode on first connect for better
// concurrent read/write performance.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/**
 * WAL + tuning pragmas for fast, concurrent local reads/writes.
 *
 * `returnsRow` matters: SQLite answers some assignment pragmas with the value it
 * settled on, and Prisma rejects those through $executeRaw ("Execute returned
 * results, which is not allowed in SQLite"). They must go through $queryRaw.
 */
const PRAGMAS: ReadonlyArray<{ sql: string; returnsRow: boolean; why: string }> = [
  { sql: "PRAGMA journal_mode=WAL;", returnsRow: true, why: "concurrent readers during a write" },
  { sql: "PRAGMA foreign_keys=ON;", returnsRow: false, why: "reject orphaned rows" },
  // Without this, two staff saving at the same moment get an instant
  // "database is locked" instead of the second one waiting its turn.
  { sql: "PRAGMA busy_timeout=8000;", returnsRow: true, why: "wait for a lock instead of failing" },
  { sql: "PRAGMA synchronous=NORMAL;", returnsRow: false, why: "safe with WAL, much faster writes" },
  { sql: "PRAGMA cache_size=-16000;", returnsRow: false, why: "~16MB page cache" },
  { sql: "PRAGMA temp_store=MEMORY;", returnsRow: false, why: "in-memory temp tables" },
];

let walEnabled = false;
export async function enableWal(): Promise<void> {
  if (walEnabled) return;
  // Applied one at a time: a single shared try/catch means one unsupported pragma
  // silently skips every pragma after it.
  for (const p of PRAGMAS) {
    try {
      if (p.returnsRow) await prisma.$queryRawUnsafe(p.sql);
      else await prisma.$executeRawUnsafe(p.sql);
    } catch (err) {
      logger.warn(`Could not apply ${p.sql} (${p.why}) — continuing.`, err);
    }
  }
  walEnabled = true;
}
