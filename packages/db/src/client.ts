import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Matches docker-compose.yml. A deployed site must set DATABASE_URL.
const LOCAL_DATABASE_URL = "postgres://champions:champions_dev@localhost:5433/champions";

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (url) return url;
  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL must be set in production");
  }
  return LOCAL_DATABASE_URL;
}

export function createDb(url = databaseUrl()) {
  const sql = postgres(url, { max: 5, onnotice: () => {} });
  return { db: drizzle(sql, { schema, casing: "snake_case" }), sql };
}

export type Db = ReturnType<typeof createDb>["db"];
