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
      // Staff reach this over the LAN, so a stolen sign-in token is a real risk rather
      // than a theoretical one. CSP is what stops injected script (say, from an imported
      // spreadsheet or a pasted lead note) reading localStorage and sending it onward.
      //
      // 'unsafe-inline' is needed for styles only — Radix, framer-motion and Sonner all
      // set inline style attributes. Scripts stay locked to same-origin bundles.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:"], // QR codes and charts render to data URIs
          fontSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      // Served over plain http on a LAN — HSTS would wrongly pin the browser to https.
      hsts: false,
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
