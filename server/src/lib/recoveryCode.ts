/**
 * The recovery code behind "Reset Password.bat" — the owner's way back in when he has
 * forgotten his password and there is nobody to phone.
 *
 * Only the bcrypt hash lives here, so this file is safe to commit: the code itself
 * exists on paper and nowhere in the repository.
 */
import bcrypt from "bcryptjs";

/**
 * Hash of the recovery code issued for this install. To issue a new one, hash its
 * normalised form (uppercase, letters and digits only) and replace this:
 *   node -e "console.log(require('bcryptjs').hashSync('CODEWITHOUTDASHES',10))"
 */
export const RECOVERY_CODE_HASH = "$2a$10$3B3f264xp5TZmmoLkrE90u1FsmK4iTSYT5BsskklGQE0qOVko2nyu";

/**
 * Codes are read off a piece of paper and typed by someone who is already flustered,
 * so lower case, missing dashes and stray spaces all have to match. The alphabet the
 * codes are generated from excludes 0/O and 1/I/L, so there is no ambiguous pair left
 * to second-guess here.
 */
export function normaliseCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** True when this is the recovery code for this install. */
export function verifyRecoveryCode(input: string, hash: string = RECOVERY_CODE_HASH): Promise<boolean> {
  return bcrypt.compare(normaliseCode(input), hash);
}
