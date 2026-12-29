import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import { consumeRateLimit, deleteExpiredRateLimits } from "../src/rateLimit";
import * as t from "../src/schema";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_rate_limit_test";
const adminUrl = databaseUrl();
const NOW = new Date("2026-06-01T12:00:00Z");
const RULE = { window: 60, max: 3 };

let handle: ReturnType<typeof createDb>;

const later = (seconds: number) => new Date(NOW.getTime() + seconds * 1000);
const attempt = (at = NOW, key = "ana") => consumeRateLimit(handle.db, key, RULE, at);
const attempts = async (count: number) => {
  for (let i = 0; i < count; i++) await attempt();
};

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
});

beforeEach(async () => {
  await handle.db.delete(t.rateLimit);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("consumeRateLimit", () => {
  it("allows up to the limit, then says how long to wait", async () => {
    for (let i = 0; i < RULE.max; i++) expect(await attempt()).toEqual({ allowed: true, retryAfter: null });

    expect(await attempt(later(10))).toEqual({ allowed: false, retryAfter: 50 });
  });

  it("starts again when the window ends, however many tries were refused", async () => {
    await attempts(RULE.max);
    await attempt(later(59));

    expect((await attempt(later(60))).allowed).toBe(true);
  });

  it("counts each key on its own", async () => {
    await attempts(RULE.max);

    expect((await attempt(NOW, "ben")).allowed).toBe(true);
  });

  it("lets no more than the limit through when tries arrive together", async () => {
    const decisions = await Promise.all(Array.from({ length: 20 }, () => attempt()));

    expect(decisions.filter((decision) => decision.allowed)).toHaveLength(RULE.max);
  });
});

describe("deleteExpiredRateLimits", () => {
  it("removes only the counts whose window has ended", async () => {
    await attempt(later(-120), "old");
    await attempt(NOW, "live");

    expect(await deleteExpiredRateLimits(handle.db, NOW)).toBe(1);
    expect((await handle.db.select().from(t.rateLimit)).map((row) => row.key)).toEqual(["live"]);
  });
});
