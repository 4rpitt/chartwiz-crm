import { Router } from "express";
import { spawn } from "node:child_process";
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
