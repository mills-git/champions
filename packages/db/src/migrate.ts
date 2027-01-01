import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb, type Db } from "./client";
import { requireDatabaseOrExit } from "./reachable";

const migrationsFolder = resolve(dirname(fileURLToPath(import.meta.url)), "../migrations");

export async function runMigrations(db: Db) {
  await migrate(db, { migrationsFolder });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await requireDatabaseOrExit();
  const { db, sql } = createDb();
  await runMigrations(db);
  await sql.end();
  console.log("Migrations applied.");
}
