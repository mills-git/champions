import { createDb, databaseUrl, requireDatabase, tables } from "@champions/db";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { runMigrations } from "../../../packages/db/src/migrate";
import { getAuth } from "../lib/auth";
import { getDb } from "../lib/db";
import { LIMITS } from "../lib/rate-limit";
import { signInTargets } from "../lib/sign-in";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_sign_in_limit_test";

// Set before `lib/auth` is loaded, which reads them once.
const adminUrl = await vi.hoisted(async () => {
  const { databaseUrl } = await import("@champions/db");
  const admin = databaseUrl();
  process.env.DATABASE_URL = admin.replace(/\/[^/]+$/, "/champions_sign_in_limit_test");
  process.env.BETTER_AUTH_URL = "http://localhost:3100";
  process.env.BETTER_AUTH_SECRET = "a-test-secret-that-is-long-enough-to-pass";
  process.env.GOOGLE_CLIENT_ID = "test-client";
  process.env.GOOGLE_CLIENT_SECRET = "test-secret";
  return admin;
});

const ADDRESS = "203.0.113.7";

const signIn = (address: string, targets: { callbackURL: string; errorCallbackURL?: string } = { callbackURL: "/" }) =>
  getAuth().handler(
    new Request("http://localhost:3100/api/auth/sign-in/social", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3100", "x-forwarded-for": address },
      body: JSON.stringify({ provider: "google", ...targets }),
    }),
  );

beforeAll(async () => {
  await requireDatabase(adminUrl);
  const admin = createDb(adminUrl);
  await admin.db.execute(sql.raw(`drop database if exists ${TEST_DATABASE} with (force)`));
  await admin.db.execute(sql.raw(`create database ${TEST_DATABASE}`));
  await admin.sql.end();
  expect(databaseUrl()).toContain(TEST_DATABASE);
  await runMigrations(getDb());
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("signing in", () => {
  it("accepts the return addresses built for a page with a query string", async () => {
    const targets = signInTargets("/following", "?tab=teams&q=tom+brady%27s");

    expect((await signIn("203.0.113.9", targets)).status).toBe(200);
    expect((await signIn("203.0.113.9", signInTargets("/sign-in", "?next=%2Fidols"))).status).toBe(200);
  });

  it("is refused after too many tries from one address, which isn't stored", async () => {
    for (let i = 0; i < LIMITS.signIn.max; i++) expect((await signIn(ADDRESS)).status).toBe(200);

    expect((await signIn(ADDRESS)).status).toBe(429);
    expect((await signIn("203.0.113.8")).status).toBe(200);
    expect(JSON.stringify(await getDb().select().from(tables.rateLimit))).not.toContain("203.0.113");
  });
});
