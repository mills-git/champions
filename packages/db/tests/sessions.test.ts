import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import * as t from "../src/schema";
import { deleteExpiredSessions } from "../src/sessions";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_sessions_test";
const adminUrl = databaseUrl();
const NOW = new Date("2026-06-01T12:00:00Z");

let handle: ReturnType<typeof createDb>;

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("deleteExpiredSessions", () => {
  it("removes expired sessions and leaves live ones and their user", async () => {
    const { db } = handle;
    await db.insert(t.user).values({ id: "ana", name: "Ana", email: "ana@example.test" });
    const session = (id: string, expiresAt: string) => ({
      id,
      token: id,
      userId: "ana",
      expiresAt: new Date(expiresAt),
    });
    await db
      .insert(t.session)
      .values([session("old", "2026-05-31T12:00:00Z"), session("live", "2026-06-02T12:00:00Z")]);

    expect(await deleteExpiredSessions(db, NOW)).toBe(1);
    expect(await deleteExpiredSessions(db, NOW)).toBe(0);

    expect((await db.select().from(t.session)).map((row) => row.id)).toEqual(["live"]);
    expect(await db.select().from(t.user)).toHaveLength(1);
  });
});
