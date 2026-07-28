/**
 * Lists the accounts that can sign in.
 *
 *   npm run list-users --workspace server
 *
 * Used by "Change Admin Login.bat" so the admin can see the exact email to type,
 * and useful on its own for checking who still has access.
 */
import { prisma } from "../config/prisma.js";

async function main() {
  const users = await prisma.user.findMany({
    select: { name: true, email: true, role: true, isActive: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });

  if (users.length === 0) {
    console.log("No accounts exist yet. Run the database seed to create the first admin.");
    return;
  }

  console.log("");
  console.log("  ROLE        EMAIL                              NAME                ACCESS");
  console.log("  " + "-".repeat(78));
  for (const u of users) {
    console.log(
      `  ${u.role.padEnd(11)} ${u.email.padEnd(34)} ${u.name.padEnd(19)} ${u.isActive ? "active" : "REMOVED"}`
    );
  }
  console.log("");
}

main()
  .catch((err) => {
    console.error("Could not read the accounts:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
