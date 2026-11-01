import { createDb, type Db } from "@champions/db";

const holder = globalThis as typeof globalThis & { championsDb?: Db };

/** Created on first use, and reused across hot reloads so connections don't pile up. */
export function getDb(): Db {
  holder.championsDb ??= createDb().db;
  return holder.championsDb;
}
