import { verifyPassword } from "../../lib/password.js";

/**
 * Passwords that ship with the app or get typed as a placeholder during setup. An
 * account still using one is effectively open to anyone on the office Wi-Fi, since
 * these are guessable rather than secret.
 */
const KNOWN_DEFAULTS = [
  "admin123",
  "password123",
  "change-me-on-first-login",
  "admin",
  "12345678",
  "password",
  "chartwiz",
];

/**
 * Cached by password hash rather than by user id, so the entry becomes stale the
 * moment someone changes their password — no explicit invalidation needed.
 *
 * bcrypt is deliberately slow, and this is checked on a polled endpoint, so without
 * caching every notification refresh would burn ~100ms per candidate.
 */
const cache = new Map<string, boolean>();
const MAX_CACHE = 200;

/** True when this password hash matches one of the known default passwords. */
export async function usesDefaultPassword(passwordHash: string): Promise<boolean> {
  const cached = cache.get(passwordHash);
  if (cached !== undefined) return cached;

  let weak = false;
  for (const candidate of KNOWN_DEFAULTS) {
    if (await verifyPassword(candidate, passwordHash)) {
      weak = true;
      break;
    }
  }

  // Bounded so a long-running server with many password changes cannot grow forever.
  if (cache.size >= MAX_CACHE) cache.clear();
  cache.set(passwordHash, weak);
  return weak;
}

/** Exposed for tests. */
export const KNOWN_DEFAULT_PASSWORDS: readonly string[] = KNOWN_DEFAULTS;
