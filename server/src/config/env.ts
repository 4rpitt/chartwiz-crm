import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureJwtSecret } from "./secrets.js";
import { mayDisableAuth } from "./host.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, "../../.env");
dotenv.config({ path: ENV_PATH });

// Replace a missing/placeholder signing key with one unique to this machine before
// anything can sign or verify a token. See secrets.ts for why this runs at boot.
const jwt = ensureJwtSecret(ENV_PATH);

function required(key: string, fallback?: string): string {
  const v = process.env[key] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${key}`);
  return v;
}

// Address the server listens on. The default reaches the whole LAN so staff can use the
// app from their own devices; set HOST=127.0.0.1 to restrict it to this PC.
const HOST = process.env.HOST ?? "0.0.0.0";

const authDisabledRequested = process.env.AUTH_DISABLED === "true";
const authDisabledAllowed = mayDisableAuth(authDisabledRequested, HOST);

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  PORT: Number(process.env.PORT ?? 4000),
  DATABASE_URL: required("DATABASE_URL", "file:./dev.db"),
  JWT_SECRET: jwt.secret,
  /** True when this boot generated a fresh signing key (everyone must sign in again). */
  JWT_SECRET_ROTATED: jwt.rotated,
  /** False when .env could not be written — the new key lives only for this process. */
  JWT_SECRET_PERSISTED: jwt.persisted,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? "7d",
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  SEED_ADMIN_NAME: process.env.SEED_ADMIN_NAME ?? "Admin",
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL ?? "admin@institute.com",
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD ?? "admin123",
  HOST,
  // Login required for everyone (admin + staff), unless no-login mode was requested AND
  // the server is bound to this PC only. See authDisabledAllowed above.
  AUTH_DISABLED: authDisabledAllowed,
  /** True when no-login mode was asked for but refused because the app is on the LAN. */
  AUTH_DISABLED_REFUSED: authDisabledRequested && !authDisabledAllowed,
  // When true the server opens the default browser once it is ready (desktop launch).
  OPEN_BROWSER: process.env.OPEN_BROWSER === "true",
  // Serve the built client (client/dist) from the API process (single-window app).
  SERVE_CLIENT: process.env.SERVE_CLIENT !== "false",
  // Optional second destination for every backup (USB stick, OneDrive, network drive),
  // so a dead disk on this PC does not take the backups with it.
  BACKUP_MIRROR_DIR: process.env.BACKUP_MIRROR_DIR?.trim() || null,
  isProd: (process.env.NODE_ENV ?? "development") === "production",
} as const;
