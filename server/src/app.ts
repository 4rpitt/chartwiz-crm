import express from "express";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./config/env.js";
import { getLanUrl } from "./utils/network.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { errorHandler } from "./middleware/error.js";
import { router } from "./routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// dist/app.js → ../../client/dist  |  src/app.ts → ../../client/dist
const CLIENT_DIR = path.resolve(__dirname, "../../client/dist");

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false, // single-origin desktop app; CSP not needed
    })
  );
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  if (!env.isProd) app.use(morgan("dev"));

  app.get("/health", (_req, res) => res.json({ ok: true, ts: Date.now() }));
  // Public config — lets the UI know it can skip the login screen + the LAN share link.
  app.get("/api/config", (_req, res) => res.json({ authDisabled: env.AUTH_DISABLED, shareUrl: getLanUrl(env.PORT) }));

  app.use("/api", apiLimiter, router);

  // Unknown /api routes → JSON 404
  app.use("/api", (_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } }));

  // Serve the built client and SPA-fallback everything else to index.html.
  if (env.SERVE_CLIENT && fs.existsSync(CLIENT_DIR)) {
    app.use(express.static(CLIENT_DIR));
    app.get("*", (_req, res) => res.sendFile(path.join(CLIENT_DIR, "index.html")));
  }

  app.use(errorHandler);

  return app;
}
