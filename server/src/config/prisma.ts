import { PrismaClient } from "@prisma/client";

// Singleton Prisma client. Enables SQLite WAL mode on first connect for better
// concurrent read/write performance.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

let walEnabled = false;
export async function enableWal(): Promise<void> {
  if (walEnabled) return;
  try {
    // WAL + tuning pragmas for fast, concurrent local reads/writes.
    // journal_mode returns a row → must use queryRaw, not executeRaw.
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL;");
    await prisma.$executeRawUnsafe("PRAGMA foreign_keys=ON;");
    // Wait (up to 8s) for a lock instead of failing — prevents "database is locked".
    await prisma.$executeRawUnsafe("PRAGMA busy_timeout=8000;");
    // Safe with WAL and much faster writes than FULL.
    await prisma.$executeRawUnsafe("PRAGMA synchronous=NORMAL;");
    // ~16MB page cache + in-memory temp tables for snappier queries.
    await prisma.$executeRawUnsafe("PRAGMA cache_size=-16000;");
    await prisma.$executeRawUnsafe("PRAGMA temp_store=MEMORY;");
    walEnabled = true;
  } catch {
    // non-fatal
  }
}
