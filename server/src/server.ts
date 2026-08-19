import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma, enableWal } from "./config/prisma.js";
import { logger } from "./lib/logger.js";
import { ensureAuthColumns } from "./lib/ensureSchema.js";
import { startBackupScheduler } from "./modules/backup/backup.service.js";
import { startExcelExportScheduler, scheduleExcelRefresh } from "./modules/import-export/exportAll.service.js";
import { openBrowser } from "./utils/openBrowser.js";

// Any data change (create/update/delete) triggers a debounced Excel refresh so the
// "ChartWiz Data (Latest).xlsx" on disk stays current automatically.
const MUTATING = new Set(["create", "createMany", "update", "updateMany", "upsert", "delete", "deleteMany"]);
prisma.$use(async (params, next) => {
  const result = await next(params);
  if (MUTATING.has(params.action)) scheduleExcelRefresh();
  return result;
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** First non-internal IPv4 address (the LAN IP staff use to reach this PC). */
function lanIp(): string | null {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal) return iface.address;
    }
  }
  return null;
}

/** Writes a shareable note with the staff access link, next to the launcher. */
function writeStaffLink(staffUrl: string | null): void {
  try {
    const root = path.resolve(__dirname, "../..");
    const body = staffUrl
      ? `ChartWiz CRM — Staff access\r\n\r\nWhile this computer is running ChartWiz CRM, your staff can open it\r\nfrom any computer on the SAME Wi-Fi / network by visiting:\r\n\r\n    ${staffUrl}\r\n\r\nEach person signs in with the ID (email) & password the admin created for them.\r\nTip: in Edge/Chrome open the link, then menu -> Apps -> "Install this site as an app"\r\nto get a ChartWiz icon on their desktop.\r\n`
      : `ChartWiz CRM — Staff access\r\n\r\nCould not detect a network address. Connect this PC to Wi-Fi/LAN and restart.\r\n`;
    fs.writeFileSync(path.join(root, "ChartWiz - Staff Link.txt"), body);
  } catch {
    /* best-effort */
  }
}

async function bootstrap() {
  if (env.AUTH_DISABLED_REFUSED) {
    logger.warn(
      `AUTH_DISABLED=true was ignored: the app is reachable on the network (HOST=${env.HOST}), ` +
        "and no-login mode would give admin rights to anyone who can open the address. " +
        "Everyone signs in with their email and password. To run without login, set HOST=127.0.0.1."
    );
  }

  if (env.JWT_SECRET_ROTATED) {
    logger.warn(
      env.JWT_SECRET_PERSISTED
        ? "This computer was using the shared example security key. A unique one was generated and saved — everyone needs to sign in once more."
        : "Generated a temporary security key because server/.env could not be written. Everyone will be signed out on every restart until that file is writable."
    );
  }

  await enableWal();

  // Verify DB connectivity at startup (the schema is pushed by `db:init`).
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
  } catch (err) {
    logger.error("Database not reachable. Run `npm run db:init`.", err);
    process.exit(1);
  }

  // An update can leave the database a column behind this build, and a missing auth
  // column takes down the login screen for everybody. Repaired here rather than left
  // for someone to notice, because the person who would notice is locked out.
  try {
    await ensureAuthColumns();
  } catch (err) {
    logger.error("Could not check the database for missing auth columns.", err);
  }

  const url = `http://localhost:${env.PORT}`;
  const ip = lanIp();
  const staffUrl = ip ? `http://${ip}:${env.PORT}` : null;
  const app = createApp();
  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info(`ChartWiz CRM ready → ${url}`);
    if (staffUrl) logger.info(`Staff on the same network → ${staffUrl}`);
    writeStaffLink(staffUrl);
    if (env.OPEN_BROWSER) setTimeout(() => openBrowser(url), 400);
  });

  // If the app is already running, just open the browser to the existing instance.
  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      logger.info(`Already running on ${url} — opening browser.`);
      if (env.OPEN_BROWSER) openBrowser(url);
      // Give the (detached) browser a moment to launch before we exit.
      setTimeout(() => process.exit(0), 1200);
      return;
    }
    logger.error("Server error:", err);
    process.exit(1);
  });

  // Daily automatic backup + daily Excel snapshot of all data
  startBackupScheduler();
  startExcelExportScheduler();

  const shutdown = async (sig: string) => {
    logger.info(`${sig} received, shutting down…`);
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // Last resort. Node's default for an unhandled rejection is to kill the process,
  // which for this app means the whole institute's CRM disappears mid-use with no
  // message on screen — every page just shows empty loading boxes. A single failed
  // query is not worth that: log it loudly and keep serving. Real faults still
  // surface as 500s through the normal error handler.
  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled promise rejection — server kept running:", reason);
  });
  process.on("uncaughtException", (err) => {
    logger.error("Uncaught exception — server kept running:", err);
  });
}

bootstrap().catch((err) => {
  logger.error("Fatal bootstrap error:", err);
  process.exit(1);
});
