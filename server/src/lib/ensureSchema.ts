/**
 * Adds auth columns that the running database is missing.
 *
 * Why this exists: `tempPasswordUntil` was added to the schema when "Reset Password.bat"
 * started handing out sign-in codes, but the database only picks a new column up when
 * the updater's `db:push` step actually runs. That step was silent about failing, so an
 * install could end up running new code against an old table — and every read of the
 * User table then dies with "The column tempPasswordUntil does not exist", which is
 * both the login screen and the reset tool. The owner sees "no sign-in code was
 * created" and has no way back in, on a PC where nobody can open a terminal.
 *
 * So the repair is done here instead of being left to the updater: SQLite adds a
 * nullable column instantly and without touching a single row, and this runs from the
 * compiled build with no Prisma CLI and no dev tools — the two things a locked-out
 * machine cannot be assumed to have.
 *
 * Only nullable, additive columns belong in this list. Anything that rewrites or drops
 * data is a migration and must stay with `db:push`, where it can be seen to fail.
 */
import { prisma } from "../config/prisma.js";
import { logger } from "./logger.js";

type Column = { table: string; column: string; definition: string; why: string };

const REQUIRED: ReadonlyArray<Column> = [
  {
    table: "User",
    column: "tempPasswordUntil",
    definition: "DATETIME",
    why: "one-time sign-in codes from Reset Password.bat",
  },
  {
    table: "User",
    column: "tempPasswordHash",
    definition: "TEXT",
    why: "ties that deadline to the code, so it cannot strand a real password",
  },
];

/** Column names currently on `table`, or null when the table itself is missing. */
export async function columnsOf(table: string): Promise<string[] | null> {
  // PRAGMA is not parameterizable, so the table name is interpolated. It never comes
  // from a request — only from the REQUIRED list above.
  const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("${table}")`
  );
  return rows.length ? rows.map((r) => r.name) : null;
}

/**
 * Brings the database up to date with the auth columns this build needs.
 *
 * Safe to call on every start and from any recovery script: adding a column that is
 * already there is skipped, so this is a no-op on an install that is already correct.
 * Returns the columns it had to add, for logging.
 */
export async function ensureAuthColumns(): Promise<string[]> {
  const added: string[] = [];

  for (const { table, column, definition, why } of REQUIRED) {
    const existing = await columnsOf(table);
    // No table at all means an uninitialised database, which is `db:init`'s job —
    // inventing a table here would hide that with something half-built.
    if (!existing) continue;
    if (existing.includes(column)) continue;

    await prisma.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN "${column}" ${definition}`);
    added.push(`${table}.${column}`);
    logger.warn(`Added missing column ${table}.${column} (${why}) — the database was behind this build.`);
  }

  return added;
}

/**
 * Sets a password, and the sign-in code deadline that goes with it, using raw SQL.
 *
 * The typed API cannot be used here. A recovery tool runs on installs where the build
 * has not kept up, and `prisma generate` failing leaves a generated client built from
 * the old schema — one that rejects `tempPasswordUntil` as an unknown field before any
 * SQL is sent ("Unknown argument `tempPasswordUntil`"), even though the column is right
 * there in the database. That turns the one tool a locked-out owner has into a stack
 * trace, which is exactly what it did.
 *
 * Raw SQL never consults the generated model, so these tools keep working on a
 * half-updated machine — the only kind of machine they are ever run on.
 *
 * Formats match the typed API exactly: Prisma stores SQLite DateTime as integer
 * milliseconds, and a JS Date bound as a parameter produces that same integer, so a
 * value written here reads back as the same instant once the build catches up.
 * `updatedAt` is set by hand because @updatedAt is applied by the client, not the
 * database, and the column is NOT NULL.
 */
export async function writeCredentials(
  userId: string,
  passwordHash: string,
  tempPasswordUntil: Date | null
): Promise<void> {
  // Derived, never passed in: the deadline and the hash it applies to always describe
  // the same write, and a caller that could set one without the other is a caller that
  // could strand a deadline on somebody's real password.
  const tempPasswordHash = tempPasswordUntil ? passwordHash : null;

  await prisma.$executeRaw`
    UPDATE "User"
       SET "passwordHash"      = ${passwordHash},
           "tempPasswordUntil" = ${tempPasswordUntil},
           "tempPasswordHash"  = ${tempPasswordHash},
           "updatedAt"         = ${new Date()}
     WHERE "id" = ${userId}`;
}
