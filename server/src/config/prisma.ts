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
    // PRAGMA journal_mode returns a row → must use queryRaw, not executeRaw.
    await prisma.$queryRawUnsafe("PRAGMA journal_mode=WAL;");
    await prisma.$executeRawUnsafe("PRAGMA foreign_keys=ON;");
    walEnabled = true;
  } catch {
    // non-fatal
  }
}
