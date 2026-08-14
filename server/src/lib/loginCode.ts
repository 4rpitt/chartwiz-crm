/**
 * One-time sign-in codes handed out by "Reset Password.bat".
 *
 * The code is set as the account's actual password rather than being a separate kind of
 * credential. That means the owner signs in on the normal login screen and changes it
 * from the normal Settings screen, with the code as his "current password" — no new
 * screens to find, and nothing new to explain to someone who is already locked out.
 *
 * What stops it being a permanent backdoor is `tempPasswordUntil` on the account:
 * while it is in the future the code works, but only from the PC itself; past it the
 * code is refused. Choosing a real password clears it.
 */
import crypto from "node:crypto";

/** How long a code stays usable. Long enough to fetch reading glasses, short enough to matter. */
export const CODE_TTL_MINUTES = 30;

/** No 0/O and no 1/I/L: the code gets read off a screen and typed by hand. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A code like `4F2K-9XQ7-B3MP` — three groups of four, ~59 bits. */
export function generateLoginCode(): string {
  const group = () =>
    Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
  return [group(), group(), group()].join("-");
}

/**
 * True for an address that can only be the machine itself.
 *
 * Express reports IPv4 callers as IPv4-mapped IPv6 (`::ffff:127.0.0.1`) whenever the
 * server is listening on a dual-stack socket, which it is — so the prefix has to be
 * stripped before comparing, or every local request looks remote.
 */
export function isLoopbackAddress(ip: string | undefined): boolean {
  if (!ip) return false;
  const bare = ip.replace(/^::ffff:/i, "").trim().toLowerCase();
  return bare === "127.0.0.1" || bare === "::1" || bare === "localhost";
}

export type TempPasswordVerdict = "OK" | "EXPIRED" | "WRONG_MACHINE";

/**
 * Whether a correct password that happens to be a one-time code may be used right now.
 *
 * Only reached once the password itself has verified, so this is about *where* and
 * *when* the code is being used, never about whether it is right.
 */
export function checkTempPassword(
  tempPasswordUntil: Date | null | undefined,
  clientIp: string | undefined,
  now: Date = new Date()
): TempPasswordVerdict {
  if (!tempPasswordUntil) return "OK"; // a normal password — nothing to restrict
  if (tempPasswordUntil.getTime() < now.getTime()) return "EXPIRED";
  // The whole point of the .bat is that recovery requires being sat at the office PC.
  // Without this, a code glimpsed on that screen would work from any phone on the Wi-Fi.
  if (!isLoopbackAddress(clientIp)) return "WRONG_MACHINE";
  return "OK";
}
