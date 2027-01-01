import { createDb, databaseUrl, requireDatabase, tables } from "@champions/db";
import { makeSignature } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runMigrations } from "../../../packages/db/src/migrate";
import { getAuth } from "../lib/auth";
import { getDb } from "../lib/db";
import { todayInLondon } from "../lib/london-date";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_active_users_test";
const SECRET = "a-test-secret-that-is-long-enough-to-pass";

// Set before `lib/auth` is loaded, which reads them once.
const adminUrl = await vi.hoisted(async () => {
  const { databaseUrl } = await import("@champions/db");
  const admin = databaseUrl();
  process.env.DATABASE_URL = admin.replace(/\/[^/]+$/, "/champions_active_users_test");
  process.env.BETTER_AUTH_URL = "http://localhost:3100";
  process.env.BETTER_AUTH_SECRET = "a-test-secret-that-is-long-enough-to-pass";
  return admin;
});

const sessionCookie = async (token: string) =>
  `better-auth.session_token=${encodeURIComponent(`${token}.${await makeSignature(token, SECRET)}`)}`;

const checkSession = (cookie?: string) =>
  getAuth().handler(new Request("http://localhost:3100/api/auth/get-session", { headers: cookie ? { cookie } : {} }));

beforeAll(async () => {
  await requireDatabase(adminUrl);
  const admin = createDb(adminUrl);
  await admin.db.execute(sql.raw(`drop database if exists ${TEST_DATABASE} with (force)`));
  await admin.db.execute(sql.raw(`create database ${TEST_DATABASE}`));
  await admin.sql.end();
  expect(databaseUrl()).toContain(TEST_DATABASE);
  await runMigrations(getDb());

  await getDb().insert(tables.user).values({ id: "ana", name: "Ana", email: "ana@example.test" });
  await getDb()
    .insert(tables.session)
    .values({ id: "session-ana", token: "ana-token", userId: "ana", expiresAt: new Date(Date.now() + 86_400_000) });
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("counting active users", () => {
  it("records nothing for a visitor who isn't signed in", async () => {
    expect((await checkSession()).status).toBe(200);
    expect(await getDb().select().from(tables.activeDay)).toEqual([]);
  });

  it("records today once for a signed-in visitor, from the browser or the server", async () => {
    const cookie = await sessionCookie("ana-token");
    expect((await (await checkSession(cookie)).json()).user.id).toBe("ana");
    await getAuth().api.getSession({ headers: new Headers({ cookie }) });

    const { year, month, day } = todayInLondon();
    const today = new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
    expect(await getDb().select().from(tables.activeDay)).toEqual([{ userId: "ana", day: today }]);
  });

  it("still signs someone in when the count can't be saved", async () => {
    await getDb().execute(sql`drop table active_day`);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await checkSession(await sessionCookie("ana-token"));

    expect((await response.json()).user.id).toBe("ana");
    expect(log).toHaveBeenCalledWith("[activity] not recorded:", expect.anything());
    log.mockRestore();
  });
});
