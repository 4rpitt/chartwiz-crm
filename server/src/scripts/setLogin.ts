/**
 * Changes the email and/or password someone signs in with.
 *
 *   npm run set-login --workspace server -- <current-email> [--email <new>] [--password <new>]
 *
 * The in-app change needs the CURRENT password, which is no help when nobody
 * remembers it, and the UI has no way to change an account's email at all.
 */
import { prisma } from "../config/prisma.js";
import { hashPassword } from "../lib/password.js";
import { ensureAuthColumns, writeCredentials } from "../lib/ensureSchema.js";

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const USAGE =
  "Usage: npm run set-login --workspace server -- <current-email> [--email <new-email>] [--password <new-password>]";

function parseArgs(argv: string[]) {
  const [currentEmail, ...rest] = argv;
  let newEmail: string | undefined;
  let newPassword: string | undefined;

  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i];
    const value = rest[i + 1];
    if (!value) throw new Error(`Missing value after ${flag}`);
    if (flag === "--email") newEmail = value.trim();
    else if (flag === "--password") newPassword = value;
    else throw new Error(`Unknown option ${flag}`);
  }
  return { currentEmail: currentEmail?.trim(), newEmail, newPassword };
}

async function main() {
  const { currentEmail, newEmail, newPassword } = parseArgs(process.argv.slice(2));

  if (!currentEmail) {
    console.error(USAGE);
    process.exit(1);
  }
  if (!newEmail && !newPassword) {
    console.error("Nothing to change — pass --email, --password, or both.");
    console.error(USAGE);
    process.exit(1);
  }
  if (newEmail && !EMAIL_PATTERN.test(newEmail)) {
    console.error(`"${newEmail}" is not a valid email address.`);
    process.exit(1);
  }
  if (newPassword && newPassword.length < MIN_PASSWORD_LENGTH) {
    console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    process.exit(1);
  }

  // Reading a User row at all fails if the database is missing an auth column, so the
  // repair has to come before the lookup, not just before the write.
  await ensureAuthColumns();

  const user = await prisma.user.findUnique({ where: { email: currentEmail } });
  if (!user) {
    const all = await prisma.user.findMany({ select: { email: true, role: true } });
    console.error(`No account with email "${currentEmail}". Known accounts:`);
    for (const u of all) console.error(`  ${u.email}  (${u.role})`);
    process.exit(1);
  }

  // Email is unique in the schema; check first so the failure reads clearly.
  if (newEmail && newEmail !== currentEmail) {
    const taken = await prisma.user.findUnique({ where: { email: newEmail } });
    if (taken) {
      console.error(`"${newEmail}" is already used by another account.`);
      process.exit(1);
    }
  }

  // The password goes through raw SQL so this still works where the build is behind
  // (see writeCredentials); the email is an old, ordinary column that any generated
  // client already knows, so it stays on the typed API.
  if (newPassword) {
    // A password set deliberately is not a one-time code, so any live code ends here.
    await writeCredentials(user.id, await hashPassword(newPassword), null);
  }
  if (newEmail) {
    await prisma.user.update({ where: { id: user.id }, data: { email: newEmail } });
  }

  console.log(`Updated ${user.name} (${user.role}).`);
  if (newEmail) console.log(`  Signs in with: ${newEmail}`);
  if (newPassword) console.log("  Password changed.");
  console.log("They must sign in again on every device.");
}

main()
  .catch((err) => {
    console.error("Could not update the account:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
