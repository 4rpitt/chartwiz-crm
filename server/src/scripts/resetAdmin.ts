/**
 * Resets the admin's password without knowing the current one — or the email.
 *
 *   npm run reset-admin --workspace server -- <new-password> [--email <email>]
 *
 * For whoever maintains the install. The owner's own route is "Reset Password.bat",
 * which issues a short-lived sign-in code; this one is deliberately unguarded because
 * running it already requires a command line on the machine.
 *
 * "Change Admin Login.bat" asks which account to change, which is one question too many
 * when you are reading instructions to someone over the phone.
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Loaded here, and the reset logic imported dynamically below, because PrismaClient reads
// DATABASE_URL when it is constructed and a static import would build it first. Recovery
// has to work on a machine nobody can inspect, so the env is loaded outright rather than
// relying on Prisma finding the .env itself. config/env.ts would do this too, but
// importing it can rotate the JWT secret as a side effect.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const USAGE = "Usage: npm run reset-admin --workspace server -- <new-password> [--email <email>]";

async function main() {
  const [password, ...rest] = process.argv.slice(2);
  let email: string | undefined;
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i];
    const value = rest[i + 1];
    if (!value) throw new Error(`Missing value after ${flag}`);
    if (flag === "--email") email = value.trim();
    else throw new Error(`Unknown option ${flag}`);
  }

  if (!password) {
    console.error(USAGE);
    process.exit(1);
  }

  const { resetAdminPassword, ResetError } = await import("../lib/adminReset.js");
  const { prisma } = await import("../config/prisma.js");
  const { ensureAuthColumns } = await import("../lib/ensureSchema.js");

  try {
    // Clearing a live sign-in code writes tempPasswordUntil, so this needs the column
    // just as much as issuing one does.
    await ensureAuthColumns();

    const admin = await resetAdminPassword(password, email);
    console.log("");
    console.log(`  Password reset for ${admin.name}.`);
    console.log(`  Sign in with:  ${admin.email}`);
    console.log(`  Password:      ${password}`);
    console.log("");
  } catch (err) {
    console.error(err instanceof ResetError ? err.message : `Could not reset the password: ${err}`);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Could not reset the password:", err instanceof Error ? err.message : err);
  process.exit(1);
});
