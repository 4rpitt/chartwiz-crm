import fs from "node:fs";
import crypto from "node:crypto";

/**
 * Secrets that shipped as templates or examples. Any install still using one of
 * these is effectively running with a publicly-known signing key — anybody who
 * has seen the repo could mint a valid admin token. They are replaced on boot.
 */
const PLACEHOLDER_SECRETS = new Set([
  "change-this-to-a-long-random-string-in-production",
  "dev-secret-change-me",
  "dev-secret-please-change-0a1b2c3d4e5f6g7h8i9j-coaching-crm",
]);

const MIN_SECRET_LENGTH = 32;

export function isWeakSecret(secret: string | undefined): boolean {
  if (!secret) return true;
  if (PLACEHOLDER_SECRETS.has(secret)) return true;
  return secret.length < MIN_SECRET_LENGTH;
}

/** Writes (or replaces) a single KEY="value" line in a .env file, preserving the rest. */
function persistEnvValue(envPath: string, key: string, value: string): boolean {
  try {
    const line = `${key}="${value}"`;
    const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
    const pattern = new RegExp(`^${key}=.*$`, "m");
    const next = pattern.test(existing)
      ? existing.replace(pattern, line)
      : `${existing.replace(/\s*$/, "")}\n${line}\n`;
    fs.writeFileSync(envPath, next, "utf8");
    return true;
  } catch {
    // Read-only install directory — fall back to a process-lifetime secret.
    return false;
  }
}

/**
 * Guarantees a strong JWT signing secret for this install.
 *
 * Every ChartWiz PC creates its own `.env` from `.env.example` at setup time, and
 * `.env` is gitignored — so an update can never rotate a weak secret by shipping a
 * new file. Instead we detect a weak/placeholder secret at boot, generate a unique
 * one for this machine, and persist it back to `.env`.
 *
 * Rotating invalidates existing tokens, so everyone signs in once more. That happens
 * a single time, on the first boot after this update.
 */
export function ensureJwtSecret(envPath: string): { secret: string; rotated: boolean; persisted: boolean } {
  const current = process.env.JWT_SECRET;
  if (!isWeakSecret(current)) return { secret: current as string, rotated: false, persisted: true };

  const secret = crypto.randomBytes(48).toString("base64url");
  const persisted = persistEnvValue(envPath, "JWT_SECRET", secret);
  process.env.JWT_SECRET = secret;
  return { secret, rotated: true, persisted };
}
