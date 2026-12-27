import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadContent } from "@champions/content-schema";
import { createDb, databaseUrl } from "../src/client";
import { chooseIdol, getIdol, getIdolRankings, PRIVATE_RULES, PUBLIC_RULES } from "../src/idols";
import { runMigrations } from "../src/migrate";
import { removeSeedUsers, seedUsers } from "../src/seedUsers";
import * as t from "../src/schema";
import { syncContent } from "../src/sync";

// Its own database, so this file can run alongside the sync tests.
const TEST_DATABASE = "champions_idols_test";
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../../content-schema/fixtures"));
const adminUrl = databaseUrl();

let handle: ReturnType<typeof createDb>;
const db = () => handle.db;

const NOW = new Date("2026-06-01T12:00:00Z");
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 60 * 60 * 1000);
const daysLater = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

async function addUser(id: string, { createdAt = hoursAgo(24 * 365), verified = true } = {}) {
  await db()
    .insert(t.user)
    .values({ id, name: id, email: `${id}@example.test`, emailVerified: verified, createdAt });
}

/** Gives each user an idol, all chosen at `NOW`. */
async function addFans(picks: Record<string, string>, options?: Parameters<typeof addUser>[1]) {
  for (const [userId, entityId] of Object.entries(picks)) {
    await addUser(userId, options);
    expect(await chooseIdol(db(), userId, entityId, { now: NOW })).toEqual({ ok: true, changed: true });
  }
}

async function changeLog(userId: string) {
  return db()
    .select({ from: t.idolChangeLog.fromEntityId, to: t.idolChangeLog.toEntityId })
    .from(t.idolChangeLog)
    .where(eq(t.idolChangeLog.userId, userId))
    .orderBy(t.idolChangeLog.id);
}

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
  await syncContent(handle.db, fixtures);
});

beforeEach(async () => {
  // Removing users removes their idols and change logs with them.
  await db().delete(t.user);
  await db().update(t.entity).set({ removedAt: null });
});

afterAll(async () => {
  await handle.sql.end();
});

describe("chooseIdol", () => {
  it("sets a first idol and logs it", async () => {
    await addUser("ana");
    expect(await chooseIdol(db(), "ana", "fixture-golfer", { now: NOW })).toEqual({ ok: true, changed: true });
    expect(await getIdol(db(), "ana")).toMatchObject({ entityId: "fixture-golfer", displayName: "Gil Golfer" });
    expect(await changeLog("ana")).toEqual([{ from: null, to: "fixture-golfer" }]);
  });

  it("does nothing when the same idol is chosen again", async () => {
    await addFans({ ana: "fixture-golfer" });
    expect(await chooseIdol(db(), "ana", "fixture-golfer", { now: NOW })).toEqual({ ok: true, changed: false });
    expect(await changeLog("ana")).toHaveLength(1);
  });

  it("replaces the idol and clears it, logging each change", async () => {
    await addFans({ ana: "fixture-golfer" });
    await chooseIdol(db(), "ana", "fixture-darts", { now: NOW });
    expect((await getIdol(db(), "ana"))?.entityId).toBe("fixture-darts");
    await chooseIdol(db(), "ana", null, { now: NOW });
    expect(await getIdol(db(), "ana")).toBeNull();
    expect(await changeLog("ana")).toEqual([
      { from: null, to: "fixture-golfer" },
      { from: "fixture-golfer", to: "fixture-darts" },
      { from: "fixture-darts", to: null },
    ]);
  });

  it("refuses champions that don't exist or were removed", async () => {
    await addUser("ana");
    expect(await chooseIdol(db(), "ana", "nobody")).toEqual({ ok: false, reason: "unknown-champion" });
    await db().update(t.entity).set({ removedAt: NOW }).where(eq(t.entity.id, "fixture-golfer"));
    expect(await chooseIdol(db(), "ana", "fixture-golfer")).toEqual({ ok: false, reason: "unknown-champion" });
    expect(await changeLog("ana")).toEqual([]);
  });

  it("refuses teams, keeping the current idol", async () => {
    await addFans({ ana: "fixture-golfer" });
    expect(await chooseIdol(db(), "ana", "fixture-club")).toEqual({ ok: false, reason: "unknown-champion" });
    expect((await getIdol(db(), "ana"))?.entityId).toBe("fixture-golfer");
    expect(await changeLog("ana")).toHaveLength(1);
  });

  it("with the public rules, allows one change every 3 days but never limits the first choice", async () => {
    await addUser("ana");
    const rules = PUBLIC_RULES;
    expect(await chooseIdol(db(), "ana", "fixture-golfer", { now: NOW, rules })).toEqual({ ok: true, changed: true });
    expect(await chooseIdol(db(), "ana", "fixture-darts", { now: daysLater(2), rules })).toEqual({
      ok: false,
      reason: "too-soon",
      nextChangeAt: daysLater(3),
    });
    expect(await chooseIdol(db(), "ana", "fixture-darts", { now: daysLater(3), rules })).toEqual({
      ok: true,
      changed: true,
    });
  });

  it("lets only one of two simultaneous changes through the cooldown", async () => {
    await addFans({ ana: "fixture-golfer" });
    const later = { now: daysLater(4), rules: PUBLIC_RULES };
    const results = await Promise.all([
      chooseIdol(db(), "ana", "fixture-darts", later),
      chooseIdol(db(), "ana", "fixture-chess", later),
    ]);
    // Both are 4 days after the first choice, but the second change is then only moments after the first.
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await changeLog("ana")).toHaveLength(2);
  });

  it("goes when the user's account is deleted", async () => {
    await addFans({ ana: "fixture-golfer" });
    await db().delete(t.user).where(eq(t.user.id, "ana"));
    expect(await db().select().from(t.idolChoice)).toEqual([]);
  });
});

describe("getIdolRankings", () => {
  it("ranks champions by fans, with ties sharing a rank", async () => {
    await addFans({
      a: "fixture-golfer",
      b: "fixture-golfer",
      c: "fixture-golfer",
      d: "fixture-transfer",
      e: "fixture-transfer",
      f: "fixture-chess",
      g: "fixture-chess",
      h: "fixture-darts",
    });
    const ranking = await getIdolRankings(db(), { now: NOW });
    expect(ranking.total).toBe(8);
    expect(ranking.rows.map((r) => [r.rank, r.entityId, r.count])).toEqual([
      [1, "fixture-golfer", 3],
      // Equal counts are listed by name: Cal Chess before Tess Transfer.
      [2, "fixture-chess", 2],
      [2, "fixture-transfer", 2],
      [4, "fixture-darts", 1],
    ]);
  });

  it("ranks within one sport", async () => {
    await addFans({ a: "fixture-golfer", b: "fixture-chess", c: "fixture-chess-rival", d: "fixture-chess-rival" });
    const chess = await getIdolRankings(db(), { sportId: "chess", now: NOW });
    expect(chess.rows.map((r) => [r.rank, r.entityId])).toEqual([
      [1, "fixture-chess-rival"],
      [2, "fixture-chess"],
    ]);
    expect(chess.total).toBe(3);
  });

  it("follows a change of idol and leaves out removed champions", async () => {
    await addFans({ a: "fixture-golfer", b: "fixture-golfer", c: "fixture-darts" });
    await chooseIdol(db(), "b", "fixture-darts", { now: NOW });
    await db().update(t.entity).set({ removedAt: NOW }).where(eq(t.entity.id, "fixture-golfer"));
    const ranking = await getIdolRankings(db(), { now: NOW });
    expect(ranking.rows.map((r) => [r.entityId, r.count])).toEqual([["fixture-darts", 2]]);
  });

  it("with the public rules, counts only verified accounts at least a day old", async () => {
    await addFans({ old: "fixture-golfer" });
    await addFans({ young: "fixture-golfer" }, { createdAt: hoursAgo(23) });
    await addFans({ unverified: "fixture-golfer" }, { verified: false });
    const rules = { ...PUBLIC_RULES, minVotesToShow: 0 };
    expect((await getIdolRankings(db(), { now: NOW, rules })).total).toBe(1);
    expect((await getIdolRankings(db(), { now: NOW, rules: PRIVATE_RULES })).total).toBe(3);
  });

  it("with the public rules, shows a ranking from the first counted idol", async () => {
    await addFans({ a: "fixture-golfer" });
    const ranking = await getIdolRankings(db(), { now: NOW, rules: PUBLIC_RULES });
    expect(ranking.shown).toBe(true);
    expect(ranking.rows.map((r) => r.entityId)).toEqual(["fixture-golfer"]);
  });

  it("stays hidden until there are enough counted idols for the threshold", async () => {
    await addFans({ a: "fixture-golfer", b: "fixture-darts" });
    const rules = { ...PUBLIC_RULES, minVotesToShow: 3 };
    expect(await getIdolRankings(db(), { now: NOW, rules })).toEqual({ total: 2, shown: false, rows: [] });
    const enough = { ...PUBLIC_RULES, minVotesToShow: 2 };
    expect((await getIdolRankings(db(), { now: NOW, rules: enough })).shown).toBe(true);
  });
});

describe("seedUsers", () => {
  it("gives the featured players known fan counts, and removes only test fans", async () => {
    await addFans({ real: "fixture-golfer" });
    const added = await seedUsers(db(), NOW);
    const ranking = await getIdolRankings(db(), { now: NOW });
    expect(ranking.total).toBe(added + 1);
    expect(ranking.rows[0]!.count).toBeGreaterThan(1);
    expect(ranking.rows.filter((r) => r.kind === "team")).toEqual([]);

    expect(await removeSeedUsers(db())).toBe(added);
    const after = await getIdolRankings(db(), { now: NOW });
    expect(after.rows.map((r) => [r.entityId, r.count])).toEqual([["fixture-golfer", 1]]);
  });
});
