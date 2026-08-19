/**
 * Sets a user's password from the command line.
 *
 *   npm run set-password --workspace server -- <email> <new-password>
 *
 * Exists because the in-app change requires the CURRENT password, which is no help
 * when the admin account is still on a default nobody wrote down.
 */
import { prisma } from "../config/prisma.js";
import { hashPassword } from "../lib/password.js";
import { ensureAuthColumns, writeCredentials } from "../lib/ensureSchema.js";

const MIN_LENGTH = 8;

async function main() {
  const [email, password] = process.argv.slice(2);

  if (!email || !password) {
    console.error("Usage: npm run set-password --workspace server -- <email> <new-password>");
    process.exit(1);
  }
  if (password.length < MIN_LENGTH) {
    console.error(`Password must be at least ${MIN_LENGTH} characters.`);
    process.exit(1);
  }

  // Reading a User row at all fails if the database is missing an auth column, so the
  // repair has to come before the lookup, not just before the write.
  await ensureAuthColumns();

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const all = await prisma.user.findMany({ select: { email: true, role: true } });
    console.error(`No user with email "${email}".`);
    console.error("Known accounts:");
    for (const u of all) console.error(`  ${u.email}  (${u.role})`);
    process.exit(1);
  }

  // A password set deliberately is not a one-time code, so any live code ends here.
  // Written raw so this still works where the build is behind — see writeCredentials.
  await writeCredentials(user.id, await hashPassword(password), null);

  console.log(`Password updated for ${email} (${user.role}).`);
  console.log("That person must sign in again on every device.");
}

main()
  .catch((err) => {
    console.error("Could not update the password:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
