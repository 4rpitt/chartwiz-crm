/**
 * The owner's own way back in when he has forgotten his password.
 *
 *   npm run recover-admin --workspace server -- <recovery-code> <new-password>
 *
 * Driven by "Reset Password.bat", which is the only thing the owner ever sees. This is
 * deliberately NOT exposed in the app: a "Forgot password?" link on the login screen is
 * reachable by every phone on the office Wi-Fi, since the server binds to the LAN so
 * staff can use it. A file on the PC is reachable only by someone sitting at the PC.
 *
 * Only the bcrypt hash of the recovery code is stored here, so this file is safe to
 * commit — the code itself exists on paper and in the owner's copy of it.
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyRecoveryCode } from "../lib/recoveryCode.js";

// Loaded here, and the reset logic imported dynamically below, because PrismaClient reads
// DATABASE_URL when it is constructed and a static import would build it first.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

async function main() {
  const [code, password, ...rest] = process.argv.slice(2);
  let email: string | undefined;
  for (let i = 0; i < rest.length; i += 2) {
    if (rest[i] === "--email") email = rest[i + 1]?.trim();
  }

  if (!code || !password) {
    console.error("Usage: npm run recover-admin --workspace server -- <recovery-code> <new-password>");
    process.exit(1);
  }

  // Exit codes are the interface to "Reset Password.bat": 2 = wrong code, 3 = it must
  // ask which admin. Without them the .bat would have to guess why this failed, and
  // would end up asking "which account?" after a simple typo in the code.
  if (!(await verifyRecoveryCode(code))) {
    console.error("");
    console.error("  That recovery code is not correct.");
    console.error("  Check for mistyped characters and try again.");
    console.error("");
    process.exit(2);
  }

  const { resetAdminPassword, ResetError } = await import("../lib/adminReset.js");
  const { prisma } = await import("../config/prisma.js");

  try {
    const admin = await resetAdminPassword(password, email);
    console.log("");
    console.log(`  Password changed for ${admin.name}.`);
    console.log(`  Sign in with:  ${admin.email}`);
    console.log("");
  } catch (err) {
    if (err instanceof ResetError) {
      console.error(err.message);
      await prisma.$disconnect();
      process.exit(err.kind === "AMBIGUOUS" ? 3 : 1);
    }
    console.error(`Could not change the password: ${err}`);
    await prisma.$disconnect();
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Could not change the password:", err instanceof Error ? err.message : err);
  process.exit(1);
});
