import { Router } from "express";
import { spawn, execFile } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/rbac.js";
import { logger } from "../../lib/logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../../.."); // repo root (dev & dist)

export const systemRouter = Router();
systemRouter.use(authenticate);

const RUNNER_VBS = path.join(ROOT, "_update-runner.vbs");
const UPDATE_BAT = path.join(ROOT, "Update ChartWiz CRM.bat");
const SCHEDULE_FILE = "_apply-schedule.bat";
const SCHEDULE_BAT = path.join(ROOT, SCHEDULE_FILE);

/**
 * The Windows scheduled task that checks for updates. The name is the one the .bat
 * files have always used, so switching auto-update on from here and switching it on by
 * double-clicking "Enable Daily Auto-Update.bat" mean the same single task — not two
 * schedules quietly running side by side.
 */
const TASK_NAME = "ChartWiz Daily Update";

/**
 * What the schedule does, in the words the screen uses. The times themselves live in
 * _apply-schedule.bat, which is the one place they are defined; this only describes it.
 */
const AUTO_UPDATE_SUMMARY = "Every 2 hours, 8:00 AM to 8:00 PM";

/** Runs a command and resolves with its exit code rather than throwing on a non-zero one. */
function run(cmd: string, args: string[]): Promise<number> {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd: ROOT, windowsHide: true }, (err) => {
      if (!err) return resolve(0);
      // execFile puts the process's exit status on the error. A spawn failure has no
      // numeric code, and "it did not work" is all the caller needs from either.
      const code = (err as { code?: number | string }).code;
      resolve(typeof code === "number" ? code : 1);
    });
  });
}

/** Whether the scheduled update task exists on this PC right now. */
async function autoUpdateEnabled(): Promise<boolean> {
  if (process.platform !== "win32") return false;
  return (await run("schtasks", ["/Query", "/TN", TASK_NAME])) === 0;
}

/** Whether one-click update is available on this deployment. */
systemRouter.get(
  "/update-status",
  asyncHandler(async (_req, res) => {
    res.json({ supported: process.platform === "win32" && fs.existsSync(UPDATE_BAT) });
  })
);

/**
 * Current installed version info. `lastUpdate` is the build timestamp of the
 * running app (rewritten on every update/setup), so it reliably answers
 * "when was ChartWiz last updated?" without needing git.
 */
systemRouter.get(
  "/version",
  asyncHandler(async (_req, res) => {
    const artifacts = [
      path.join(ROOT, "client", "dist", "index.html"),
      path.join(ROOT, "server", "dist", "server.js"),
    ];
    let lastUpdate: string | null = null;
    for (const f of artifacts) {
      try {
        const m = fs.statSync(f).mtime;
        if (!lastUpdate || m.getTime() > new Date(lastUpdate).getTime()) lastUpdate = m.toISOString();
      } catch {
        /* artifact not present (e.g. dev mode) */
      }
    }
    res.json({ lastUpdate });
  })
);

/**
 * Admin-only: launches the Windows updater in a detached console. It stops the app,
 * pulls the latest version, rebuilds, and relaunches ChartWiz automatically.
 */
systemRouter.post(
  "/update",
  requireRole("ADMIN"),
  asyncHandler(async (_req, res) => {
    if (process.platform !== "win32") {
      return res.status(400).json({ error: { code: "UNSUPPORTED", message: "Auto-update runs on the Windows app only." } });
    }
    if (!fs.existsSync(UPDATE_BAT)) {
      return res.status(400).json({ error: { code: "NOT_FOUND", message: "Update file not found. Reinstall via git clone." } });
    }
    // Respond first, then launch the updater (which will stop this server).
    res.json({ started: true });
    setTimeout(() => {
      try {
        // Clean, non-production env so npm installs the dev build tools (tsc/vite).
        const env = { ...process.env, NODE_ENV: "", npm_config_production: "false", npm_config_omit: "" };
        if (fs.existsSync(RUNNER_VBS)) {
          // Hidden background update (no console window) — feels like a normal app.
          spawn("wscript.exe", [RUNNER_VBS], { cwd: ROOT, detached: true, stdio: "ignore", env }).unref();
        } else {
          spawn("cmd", ["/c", "start", "", UPDATE_BAT], { cwd: ROOT, detached: true, stdio: "ignore", env }).unref();
        }
      } catch (e) {
        logger.error("Failed to launch updater:", e);
      }
    }, 700);
  })
);

/**
 * Whether automatic updates are switched on, and what the schedule is.
 *
 * `supported` is false anywhere the Windows Task Scheduler is not the mechanism (a dev
 * machine, say), so the screen can leave the control out rather than offer a switch
 * that would do nothing.
 */
systemRouter.get(
  "/auto-update",
  asyncHandler(async (_req, res) => {
    const supported = process.platform === "win32" && fs.existsSync(SCHEDULE_BAT);
    res.json({
      supported,
      enabled: supported ? await autoUpdateEnabled() : false,
      summary: AUTO_UPDATE_SUMMARY,
    });
  })
);

/**
 * Admin-only: switches automatic updates on or off.
 *
 * On means registering the scheduled task from _apply-schedule.bat, so the times come
 * from the same file the updater re-applies after every update — turning it on here can
 * never disagree with what a later update sets. Off deletes the task, exactly as
 * "Disable Daily Auto-Update.bat" does.
 */
systemRouter.post(
  "/auto-update",
  requireRole("ADMIN"),
  asyncHandler(async (req, res) => {
    const enabled = req.body?.enabled !== false; // anything but an explicit false means "on"

    if (process.platform !== "win32") {
      return res.status(400).json({ error: { code: "UNSUPPORTED", message: "Automatic updates run on the Windows app only." } });
    }
    if (enabled && !fs.existsSync(SCHEDULE_BAT)) {
      return res.status(400).json({ error: { code: "NOT_FOUND", message: "Schedule file not found. Reinstall via git clone." } });
    }

    // Run by bare filename from ROOT rather than by full path: cmd.exe's quoting rules
    // for `/c` and a path containing spaces are their own trap, and the .bat locates
    // itself with %~dp0 anyway.
    const code = enabled
      ? await run("cmd", ["/c", SCHEDULE_FILE])
      : await run("schtasks", ["/Delete", "/TN", TASK_NAME, "/F"]);

    // Deleting a task that was never there is not a failure — the caller asked for it
    // to be off, and it is off. Only creating one has to have genuinely worked.
    const nowEnabled = await autoUpdateEnabled();
    if (enabled && !nowEnabled) {
      logger.error(`Could not create the "${TASK_NAME}" scheduled task (exit ${code}).`);
      return res.status(500).json({
        error: {
          code: "SCHEDULE_FAILED",
          message: "Windows would not let ChartWiz create the update schedule. Right-click \"Enable Daily Auto-Update.bat\" in the ChartWiz folder and choose \"Run as administrator\".",
        },
      });
    }

    logger.info(`Automatic updates turned ${nowEnabled ? "on" : "off"}.`);
    res.json({ enabled: nowEnabled, summary: AUTO_UPDATE_SUMMARY });
  })
);
