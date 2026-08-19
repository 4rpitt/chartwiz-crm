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

/**
 * A code like `4F2K-9XQ7` — two groups of four.
 *
 * Deliberately short. This is not a password that has to survive being harvested and
 * attacked offline for months: it is refused after 30 minutes, refused from anywhere
 * but the PC itself, and the login endpoint locks a guesser out for 15 minutes after
 * 5 wrong tries — about ten guesses in the code's entire life, against 30^8 (~2^39)
 * possibilities. What it does have to survive is being read off a console window by
 * someone who is locked out, so the shorter it is, the better it does its job.
 */
export function generateLoginCode(): string {
  const group = () =>
    Array.from({ length: 4 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join("");
  return [group(), group()].join("-");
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

/** The three credential fields this decision rests on. */
export interface TempPasswordState {
  passwordHash: string;
  tempPasswordUntil?: Date | null;
  tempPasswordHash?: string | null;
}

/**
 * Whether a correct password that happens to be a one-time code may be used right now.
 *
 * Only reached once the password itself has verified, so this is about *where* and
 * *when* the code is being used, never about whether it is right.
 */
export function checkTempPassword(
  user: TempPasswordState,
  clientIp: string | undefined,
  now: Date = new Date()
): TempPasswordVerdict {
  if (!user.tempPasswordUntil) return "OK"; // a normal password — nothing to restrict

  // The deadline belongs to the code, not to the account. Once the stored password is
  // something other than that code, the person has already chosen a real password and
  // the deadline says nothing about it — refusing here would lock somebody out of
  // their own account with their own correct password, which is how a recovery tool
  // turns into the thing you need recovering from. Any route that sets a password
  // without clearing the deadline lands here: an older build, or a script from one.
  if (user.tempPasswordHash && user.tempPasswordHash !== user.passwordHash) return "OK";

  if (user.tempPasswordUntil.getTime() < now.getTime()) return "EXPIRED";
  // The whole point of the .bat is that recovery requires being sat at the office PC.
  // Without this, a code glimpsed on that screen would work from any phone on the Wi-Fi.
  if (!isLoopbackAddress(clientIp)) return "WRONG_MACHINE";
  return "OK";
}
