/**
 * Issues a one-time sign-in code for an admin who has forgotten his password.
 *
 *   npm run login-code --workspace server -- [--email <email>]
 *
 * Driven by "Reset Password.bat". The code becomes the account's password for the next
 * half hour, so the owner signs in with it on the normal login screen and then changes
 * it from Settings — the code is what he types as his "current password" there.
 *
 * Exit codes are the interface to the .bat: 3 means "more than one admin, ask which".
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateLoginCode, CODE_TTL_MINUTES } from "../lib/loginCode.js";
import { copyToClipboard } from "../utils/clipboard.js";

// Loaded here, with the database imported dynamically below, because PrismaClient reads
// DATABASE_URL when it is constructed and a static import would build it first.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

async function main() {
  const argv = process.argv.slice(2);
  let email: string | undefined;
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i] === "--email") email = argv[i + 1]?.trim();
  }

  const { findSoleAdmin, ResetError } = await import("../lib/adminReset.js");
  const { prisma } = await import("../config/prisma.js");
  const { hashPassword } = await import("../lib/password.js");
  const { ensureAuthColumns, writeCredentials } = await import("../lib/ensureSchema.js");

  try {
    // The whole point of this tool is to work on a machine that is behind — including
    // a database that never got `tempPasswordUntil`. Without this the write below dies
    // with a Prisma column error and the owner is told no code was created, which is
    // exactly the dead end he is running this to escape.
    await ensureAuthColumns();

    const admin = await findSoleAdmin(email);
    const code = generateLoginCode();
    const until = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);

    // Raw, not prisma.user.update: on an install whose build is behind, the generated
    // client does not know tempPasswordUntil yet and refuses the write outright. See
    // writeCredentials.
    await writeCredentials(admin.id, await hashPassword(code), until);

    // Copied for him, because typing into a password box that shows nothing back is
    // the step most likely to go wrong for someone who is already locked out.
    const copied = await copyToClipboard(code);

    console.log("");
    console.log("  ============================================");
    console.log(`    TEMPORARY PASSWORD:   ${code}`);
    console.log("  ============================================");
    console.log("");
    console.log(`    Email:    ${admin.email}`);
    console.log(`    Expires:  in ${CODE_TTL_MINUTES} minutes`);
    console.log("");
    if (copied) {
      console.log("    Already copied for you - just press Ctrl+V in the");
      console.log("    password box. (Or type it in, exactly as shown.)");
    } else {
      console.log("    Type it into the password box exactly as shown.");
    }
    console.log("");
  } catch (err) {
    if (err instanceof ResetError) {
      console.error(err.message);
      await prisma.$disconnect();
      process.exit(err.kind === "AMBIGUOUS" ? 3 : 1);
    }
    throw err;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Could not create a sign-in code:", err instanceof Error ? err.message : err);
  process.exit(1);
});
