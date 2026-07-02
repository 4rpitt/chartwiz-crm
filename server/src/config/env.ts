import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function required(key: string, fallback?: string): string {
  const v = process.env[key] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${key}`);
  return v;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  PORT: Number(process.env.PORT ?? 4000),
  DATABASE_URL: required("DATABASE_URL", "file:./dev.db"),
  JWT_SECRET: required("JWT_SECRET", "dev-secret-change-me"),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN ?? "7d",
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN ?? "http://localhost:5173",
  SEED_ADMIN_NAME: process.env.SEED_ADMIN_NAME ?? "Admin",
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL ?? "admin@institute.com",
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD ?? "admin123",
  // Login required by default (staff & admin). Set AUTH_DISABLED=true for a single-user
  // no-login kiosk mode.
  AUTH_DISABLED: process.env.AUTH_DISABLED === "true",
  // When true the server opens the default browser once it is ready (desktop launch).
  OPEN_BROWSER: process.env.OPEN_BROWSER === "true",
  // Serve the built client (client/dist) from the API process (single-window app).
  SERVE_CLIENT: process.env.SERVE_CLIENT !== "false",
  isProd: (process.env.NODE_ENV ?? "development") === "production",
} as const;
