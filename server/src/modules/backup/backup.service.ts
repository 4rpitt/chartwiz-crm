import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";
import { dayjs } from "../../utils/dates.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, "../../../prisma/dev.db");
const BACKUP_DIR = path.resolve(__dirname, "../../../backups");

function ensureDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

export interface BackupFile {
  name: string;
  size: number;
  createdAt: string;
}

export async function createBackup(label = "manual"): Promise<BackupFile> {
  ensureDir();
  // Checkpoint WAL so the .db file is fully up to date before copying.
  try {
    await prisma.$queryRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE);");
  } catch {
    /* ignore */
  }
  const stamp = dayjs().format("YYYY-MM-DD_HH-mm-ss");
  const name = `backup_${label}_${stamp}.db`;
  const dest = path.join(BACKUP_DIR, name);
  fs.copyFileSync(DB_PATH, dest);
  const stat = fs.statSync(dest);
  logger.info(`Backup created: ${name} (${stat.size} bytes)`);
  mirrorBackup(dest, name);
  return { name, size: stat.size, createdAt: new Date().toISOString() };
}

/**
 * Copies a finished backup to BACKUP_MIRROR_DIR when configured. Backups that only
 * ever live on this PC's disk die with that disk, so this is the difference between
 * a hardware failure being an afternoon and being the whole institute's records.
 * Best-effort by design: a missing USB stick must never fail the real backup.
 */
function mirrorBackup(sourcePath: string, name: string): void {
  const mirror = env.BACKUP_MIRROR_DIR;
  if (!mirror) return;
  try {
    if (!fs.existsSync(mirror)) fs.mkdirSync(mirror, { recursive: true });
    fs.copyFileSync(sourcePath, path.join(mirror, name));
    logger.info(`Backup mirrored to ${mirror}`);
  } catch (err) {
    logger.warn(`Could not mirror backup to ${mirror} — the local copy is still safe.`, err);
  }
}

export function listBackups(): BackupFile[] {
  ensureDir();
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith(".db"))
    .map((f) => {
      const stat = fs.statSync(path.join(BACKUP_DIR, f));
      return { name: f, size: stat.size, createdAt: stat.mtime.toISOString() };
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function restoreBackup(name: string): Promise<void> {
  ensureDir();
  const safe = path.basename(name); // prevent traversal
  const src = path.join(BACKUP_DIR, safe);
  if (!fs.existsSync(src)) throw new Error("Backup file not found");
  // Flush pending writes, then release the live SQLite handle so the file can be
  // overwritten safely (on Windows an open handle would otherwise lock the file).
  try {
    await prisma.$queryRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE);");
  } catch {
    /* ignore */
  }
  await prisma.$disconnect();
  // Snapshot current db before overwriting
  fs.copyFileSync(DB_PATH, path.join(BACKUP_DIR, `pre-restore_${dayjs().format("YYYY-MM-DD_HH-mm-ss")}.db`));
  fs.copyFileSync(src, DB_PATH);
  // Drop stale WAL/SHM sidecars so leftover frames can't get replayed on top of
  // the restored database and silently undo the restore.
  for (const ext of ["-wal", "-shm"]) {
    const sidecar = DB_PATH + ext;
    try {
      if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
    } catch {
      /* ignore */
    }
  }
  logger.info(`Database restored from ${safe}. Restart recommended.`);
}

export function deleteBackup(name: string): void {
  const safe = path.basename(name);
  const target = path.join(BACKUP_DIR, safe);
  if (fs.existsSync(target)) fs.unlinkSync(target);
}

export function backupFilePath(name: string): string {
  return path.join(BACKUP_DIR, path.basename(name));
}

/** Schedules a daily automatic backup and prunes to the latest 14 auto-backups. */
export function startBackupScheduler() {
  const runDaily = async () => {
    try {
      await createBackup("auto");
      // prune old auto-backups
      const autos = listBackups().filter((b) => b.name.includes("_auto_"));
      autos.slice(14).forEach((b) => deleteBackup(b.name));
    } catch (e) {
      logger.error("Auto-backup failed:", e);
    }
  };
  // First run shortly after boot, then every 24h.
  setTimeout(runDaily, 60_000);
  setInterval(runDaily, 24 * 60 * 60 * 1000);
}
