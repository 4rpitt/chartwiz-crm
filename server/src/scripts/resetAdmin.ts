/**
 * Resets the admin's password without knowing the current one — or the email.
 *
 *   npm run reset-admin --workspace server -- <new-password> [--email <email>]
 *
 * "Change Admin Login.bat" asks which account to change, which is one question too
 * many when you are reading instructions to someone over the phone. Installs have
 * exactly one admin almost always, so this finds it and only asks when picking for
 * them would be a guess.
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Loaded here, and imported dynamically below, because PrismaClient reads DATABASE_URL
// when it is constructed — and a static import of prisma.js would construct it before
// this line ran. Recovery has to work on a machine nobody can inspect, so the env is
// loaded outright rather than relying on Prisma finding the .env itself. config/env.ts
// would do this too, but importing it can rotate the JWT secret as a side effect.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const { prisma } = await import("../config/prisma.js");
const { hashPassword } = await import("../lib/password.js");

const USAGE = "Usage: npm run reset-admin --workspace server -- <new-password> [--email <email>]";

/** Mirrors strongPassword in auth.schema.ts, so a password set here is one the app accepts later. */
function checkPassword(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password)) return "Password must include a letter.";
  if (!/[0-9]/.test(password)) return "Password must include a number.";
  return null;
}

function parseArgs(argv: string[]) {
  const [password, ...rest] = argv;
  let email: string | undefined;

  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i];
    const value = rest[i + 1];
    if (!value) throw new Error(`Missing value after ${flag}`);
    if (flag === "--email") email = value.trim();
    else throw new Error(`Unknown option ${flag}`);
  }
  return { password, email };
}

async function main() {
  const { password, email } = parseArgs(process.argv.slice(2));

  if (!password) {
    console.error(USAGE);
    process.exit(1);
  }
  const problem = checkPassword(password);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }

  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", ...(email ? { email } : {}) },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  if (admins.length === 0) {
    const all = await prisma.user.findMany({ select: { email: true, role: true } });
    console.error(email ? `No admin account with email "${email}".` : "No admin account exists.");
    console.error("Known accounts:");
    for (const u of all) console.error(`  ${u.email}  (${u.role})`);
    process.exit(1);
  }

  // Resetting the wrong person's password locks out someone who was fine, so stop
  // rather than pick. The caller re-runs with --email once they know which one.
  if (admins.length > 1) {
    console.error("There is more than one admin. Re-run naming the one to reset:");
    for (const u of admins) console.error(`  --email ${u.email}   (${u.name})`);
    process.exit(1);
  }

  const admin = admins[0];
  await prisma.user.update({
    where: { id: admin.id },
    data: { passwordHash: await hashPassword(password) },
  });

  console.log("");
  console.log(`  Password reset for ${admin.name}.`);
  console.log(`  Sign in with:  ${admin.email}`);
  console.log(`  Password:      ${password}`);
  console.log("");
}

main()
  .catch((err) => {
    console.error("Could not reset the password:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
