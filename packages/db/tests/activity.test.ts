import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { deleteOldActiveDays, getActiveUsers, recordActiveDay } from "../src/activity";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import * as t from "../src/schema";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_activity_test";
const adminUrl = databaseUrl();

let handle: ReturnType<typeof createDb>;
const db = () => handle.db;

const TODAY = { year: 2026, month: 6, day: 30 };
const NOW = new Date("2026-06-30T12:00:00Z");

const addUser = (id: string, createdAt = NOW) =>
  db()
    .insert(t.user)
    .values({ id, name: id, email: `${id}@example.test`, createdAt });

beforeAll(async () => {
  const admin = createDb(adminUrl);
  await admin.db.execute(sql.raw(`drop database if exists ${TEST_DATABASE} with (force)`));
  await admin.db.execute(sql.raw(`create database ${TEST_DATABASE}`));
  await admin.sql.end();
  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(db());
});

beforeEach(async () => {
  await db().delete(t.user);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("active users", () => {
  it("counts a person once a day, however often they visit", async () => {
    await addUser("ana");
    await recordActiveDay(db(), "ana", TODAY);
    await recordActiveDay(db(), "ana", TODAY);

    expect(await db().select().from(t.activeDay)).toEqual([{ userId: "ana", day: "2026-06-30" }]);
  });

  it("counts people over today, 7 days and 30 days, each once", async () => {
    const lastSeen = { today: 30, sixDaysAgo: 24, sevenDaysAgo: 23, twentyNineDaysAgo: 1, thirtyDaysAgo: 0 };
    for (const [id, day] of Object.entries(lastSeen)) {
      await addUser(id, new Date("2026-01-01T12:00:00Z"));
      await recordActiveDay(db(), id, { ...TODAY, day });
    }
    await recordActiveDay(db(), "today", { ...TODAY, day: 29 });
    await addUser("newcomer");

    expect(await getActiveUsers(db(), TODAY)).toEqual({
      daily: 1,
      weekly: 2,
      monthly: 4,
      accounts: 6,
      newAccounts: 1,
    });
  });

  it("deletes days older than 13 months", async () => {
    await addUser("ana");
    await recordActiveDay(db(), "ana", { year: 2025, month: 5, day: 29 });
    await recordActiveDay(db(), "ana", { year: 2025, month: 5, day: 30 });

    expect(await deleteOldActiveDays(db(), NOW)).toBe(1);
    expect((await db().select().from(t.activeDay)).map((row) => row.day)).toEqual(["2025-05-30"]);
  });
});
