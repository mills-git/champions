import postgres from "postgres";
import { databaseUrl } from "./client";

const NO_ANSWER = new Set(["ECONNREFUSED", "ENOTFOUND", "CONNECT_TIMEOUT"]);

class NoDatabaseError extends Error {}

const nothingAnswered = (error: unknown): boolean =>
  error instanceof Error &&
  (NO_ANSWER.has((error as NodeJS.ErrnoException).code ?? "") || nothingAnswered(error.cause));

/** Fails in plain words when no database is listening, before the driver can fail in its own. */
export async function requireDatabase(url = databaseUrl()): Promise<void> {
  const sql = postgres(url, { max: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    await sql`select 1`;
  } catch (error) {
    if (!nothingAnswered(error)) throw error;
    // Only the host, because the rest of the address holds the password.
    throw new NoDatabaseError(
      `No database at ${new URL(url).host}. Start it with \`pnpm db:up\` (Docker must be running). ` +
        "If you set DATABASE_URL, check it.",
    );
  } finally {
    await sql.end();
  }
}

/** For commands and test runs: the message alone, as a stack trace makes a stopped database look like a bug. */
export async function requireDatabaseOrExit(): Promise<void> {
  try {
    await requireDatabase();
  } catch (error) {
    if (!(error instanceof NoDatabaseError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}
