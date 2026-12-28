import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { eq, sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { loadContent, type Content, type Win } from "@champions/content-schema";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import {
  countUnread,
  fanOutEvents,
  getDailyDigest,
  listFollows,
  listTrophyUpdates,
  markAllRead,
  QuotaExceededError,
  sendDailyDigests,
  setDailyDigest,
  turnOffDigest,
  setFollow,
  type DigestBatch,
} from "../src/notifications";
import * as t from "../src/schema";
import { getAnniversaries } from "../src/onThisDay";
import { isRecentWin, syncContent } from "../src/sync";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_notify_test";
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../../content-schema/fixtures"));
const adminUrl = databaseUrl();

let handle: ReturnType<typeof createDb>;
const db = () => handle.db;

const NOW = new Date("2026-06-01T12:00:00Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * 60 * 60 * 1000);

/** A new Bowl win for the Gridiron, with the Quarterback playing in it. */
function bowlWin(label: string, extra: Partial<Win> = {}): Win {
  const template = fixtures.wins.find((w) => w.honour === "fixture-bowl")!;
  return {
    ...template,
    id: `fixture-gridiron:fixture-bowl:${label}`,
    editionId: `fixture-bowl:${label}`,
    label,
    year: Number(label),
    ...extra,
  };
}

function withWins(...wins: Win[]): Content {
  return { ...fixtures, wins: [...fixtures.wins, ...wins] };
}

async function addUser(id: string) {
  await db()
    .insert(t.user)
    .values({ id, name: `${id} Tester`, email: `${id}@example.test` });
}

async function notificationsFor(userId: string) {
  return db().select().from(t.notification).where(eq(t.notification.userId, userId));
}

/** Back to just the fixtures, with no users and no wins added by earlier tests. */
async function resetToFixtures() {
  await db().execute(sql`truncate ${t.user}, ${t.domainEvent}, ${t.win} cascade`);
  await syncContent(db(), fixtures, { now: NOW });
}

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
});

beforeEach(async () => {
  await resetToFixtures();
  await fanOutEvents(db(), NOW);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("isRecentWin", () => {
  it("counts undated wins from this year or last, and dated ones from the last 90 days", () => {
    expect(isRecentWin({ year: 2026 }, NOW)).toBe(true);
    expect(isRecentWin({ year: 2025 }, NOW)).toBe(true);
    expect(isRecentWin({ year: 2024 }, NOW)).toBe(false);
    expect(isRecentWin({ year: 2026, endOn: "2026-03-10" }, NOW)).toBe(true);
    expect(isRecentWin({ year: 2026, endOn: "2026-02-01" }, NOW)).toBe(false);
  });
});

describe("win notifications", () => {
  it("records the first sync of history without notifying anyone", async () => {
    const events = await db().select().from(t.domainEvent);
    expect(events).toHaveLength(fixtures.wins.length);
    expect(events.every((e) => e.suppressNotifications && e.fannedOutAt)).toBe(true);
  });

  it("notifies a follower of a new win exactly once", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);

    expect(await syncContent(db(), withWins(bowlWin("2026")), { now: NOW })).toEqual({ newWins: 1, announced: 1 });
    expect(await fanOutEvents(db(), NOW)).toEqual({ events: 1, notifications: 1 });

    // Running everything again changes nothing.
    expect(await syncContent(db(), withWins(bowlWin("2026")), { now: hoursLater(1) })).toEqual({
      newWins: 0,
      announced: 0,
    });
    expect(await fanOutEvents(db(), hoursLater(1))).toEqual({ events: 0, notifications: 0 });
    expect(await notificationsFor("ana")).toHaveLength(1);
  });

  it("doesn't notify again when a removed win comes back", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    await syncContent(db(), withWins(bowlWin("2026")), { now: NOW });
    await fanOutEvents(db(), NOW);
    await syncContent(db(), fixtures, { now: hoursLater(1) });
    await syncContent(db(), withWins(bowlWin("2026")), { now: hoursLater(2) });
    await fanOutEvents(db(), hoursLater(2));
    expect(await notificationsFor("ana")).toHaveLength(1);
  });

  it("notifies nobody about back-filled history", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    expect(await syncContent(db(), withWins(bowlWin("1999")), { now: NOW })).toEqual({ newWins: 1, announced: 0 });
    expect(await fanOutEvents(db(), NOW)).toEqual({ events: 0, notifications: 0 });
    expect(await notificationsFor("ana")).toEqual([]);
  });

  it("notifies nobody about a recent win added with --quiet", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    expect(await syncContent(db(), withWins(bowlWin("2026")), { now: NOW, quiet: true })).toEqual({
      newWins: 1,
      announced: 0,
    });
    await fanOutEvents(db(), NOW);
    expect(await notificationsFor("ana")).toEqual([]);
  });

  it("reaches followers of a player in a team's win, once each, even if they follow both", async () => {
    for (const id of ["teamFan", "playerFan", "bothFan", "otherFan"]) await addUser(id);
    await setFollow(db(), "teamFan", "fixture-gridiron", true);
    await setFollow(db(), "playerFan", "fixture-quarterback", true);
    await setFollow(db(), "bothFan", "fixture-gridiron", true);
    await setFollow(db(), "bothFan", "fixture-quarterback", true);
    await setFollow(db(), "otherFan", "fixture-golfer", true);

    await syncContent(db(), withWins(bowlWin("2026")), { now: NOW });
    expect(await fanOutEvents(db(), NOW)).toEqual({ events: 1, notifications: 3 });

    const [forPlayerFan] = await listTrophyUpdates(db(), "playerFan");
    expect(forPlayerFan).toMatchObject({
      label: "2026",
      winner: { id: "fixture-gridiron" },
      through: { id: "fixture-quarterback", displayName: "Quinn Quarterback" },
    });
    const [forBothFan] = await listTrophyUpdates(db(), "bothFan");
    expect(forBothFan!.through).toBeNull();
    expect(await notificationsFor("otherFan")).toEqual([]);
  });

  it("names the honour as it was called at the time", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    await syncContent(db(), withWins(bowlWin("2026")), { now: NOW });
    await fanOutEvents(db(), NOW);
    const [update] = await listTrophyUpdates(db(), "ana");
    const honour = fixtures.honours.find((h) => h.id === "fixture-bowl")!;
    expect(update!.honourName).toBe(honour.names.at(-1)!.name);
  });

  it("counts unread updates until they're marked read", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    await syncContent(db(), withWins(bowlWin("2025"), bowlWin("2026")), { now: NOW });
    await fanOutEvents(db(), NOW);
    expect(await countUnread(db(), "ana")).toBe(2);
    await markAllRead(db(), "ana", NOW);
    expect(await countUnread(db(), "ana")).toBe(0);
  });

  it("stops after unfollowing", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    await setFollow(db(), "ana", "fixture-gridiron", false);
    await syncContent(db(), withWins(bowlWin("2026")), { now: NOW });
    await fanOutEvents(db(), NOW);
    expect(await notificationsFor("ana")).toEqual([]);
    expect(await setFollow(db(), "ana", "nobody", true)).toEqual({ ok: false, reason: "unknown-champion" });
  });
});

describe("listFollows", () => {
  it("flags the country a player represents, or a team is from", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-transfer", true);
    await setFollow(db(), "ana", "fixture-club", true);
    const follows = await listFollows(db(), "ana");
    expect(Object.fromEntries(follows.map((f) => [f.entityId, f.country]))).toEqual({
      "fixture-transfer": { name: "England", code: "gb-eng" },
      "fixture-club": { name: "Italy", code: "it" },
    });
    expect(follows.map((f) => f.sportName)).toEqual(["Football", "Football"]);
  });
});

describe("sendDailyDigests", () => {
  async function newWinFor(...userIds: string[]) {
    for (const id of userIds) {
      await addUser(id);
      await setFollow(db(), id, "fixture-gridiron", true);
      await setDailyDigest(db(), id, true);
    }
    await syncContent(db(), withWins(bowlWin("2026")), { now: NOW });
    await fanOutEvents(db(), NOW);
  }

  it("sends each opted-in follower one digest, then nothing until there's news", async () => {
    await newWinFor("ana", "ben");
    await setDailyDigest(db(), "ben", false);
    const sent: DigestBatch[] = [];
    const send = async (batch: DigestBatch) => void sent.push(batch);

    expect(await sendDailyDigests(db(), send, hoursLater(1))).toMatchObject({ sent: 1 });
    expect(sent.map((b) => [b.email, b.updates.length])).toEqual([["ana@example.test", 1]]);
    expect(await sendDailyDigests(db(), send, hoursLater(30))).toMatchObject({ sent: 0 });
  });

  it("emails nobody who hasn't asked", async () => {
    await addUser("ana");
    await setFollow(db(), "ana", "fixture-gridiron", true);
    await syncContent(db(), withWins(bowlWin("2026")), { now: NOW });
    await fanOutEvents(db(), NOW);

    const { tried, send } = sender();
    expect(await getDailyDigest(db(), "ana")).toBe(false);
    expect(await sendDailyDigests(db(), send, hoursLater(1))).toEqual({ sent: 0, failed: [], deferred: 0 });
    expect(tried).toEqual([]);
  });

  it("stops once someone unsubscribes, and ignores a user who has gone", async () => {
    await newWinFor("ana");
    await turnOffDigest(db(), "ana");
    await turnOffDigest(db(), "nobody");
    expect(await getDailyDigest(db(), "ana")).toBe(false);
    expect(await sendDailyDigests(db(), async () => {}, hoursLater(1))).toMatchObject({ sent: 0 });
  });

  it("sends at most one digest a day", async () => {
    await newWinFor("ana");
    const send = async () => {};
    expect(await sendDailyDigests(db(), send, hoursLater(1))).toMatchObject({ sent: 1 });

    await syncContent(db(), withWins(bowlWin("2026"), bowlWin("2025")), { now: hoursLater(2) });
    await fanOutEvents(db(), hoursLater(2));
    expect(await sendDailyDigests(db(), send, hoursLater(3))).toMatchObject({ sent: 0, deferred: 0 });
    expect(await sendDailyDigests(db(), send, hoursLater(22))).toMatchObject({ sent: 1 });
  });

  /** Records who was tried, and throws for the chosen attempt (counting from 1). */
  function sender(failOn = 0, error = new Error("mail server down")) {
    const tried: string[] = [];
    const send = async (batch: DigestBatch) => {
      if (tried.push(batch.userId) === failOn) throw error;
    };
    return { tried, send };
  }

  it("carries on past a failure, and tries only that user next time", async () => {
    await newWinFor("ana", "ben", "cal");
    const first = sender(2, new Error("refused ben@example.test"));
    expect(await sendDailyDigests(db(), first.send, hoursLater(1))).toEqual({
      sent: 2,
      failed: [{ userId: "ben", reason: "refused [email]" }],
      deferred: 0,
    });
    expect(first.tried).toEqual(["ana", "ben", "cal"]);

    const second = sender();
    expect(await sendDailyDigests(db(), second.send, hoursLater(2))).toMatchObject({ sent: 1, failed: [] });
    expect(second.tried).toEqual(["ben"]);
  });

  it("stops at the daily limit, and sends the rest the next day", async () => {
    await newWinFor("ana", "ben", "cal");
    const { tried, send } = sender();
    const limit = { dailyLimit: 2 };
    expect(await sendDailyDigests(db(), send, hoursLater(1), limit)).toMatchObject({ sent: 2, deferred: 1 });
    expect(await sendDailyDigests(db(), send, hoursLater(2), limit)).toMatchObject({ sent: 0, deferred: 1 });
    expect(await sendDailyDigests(db(), send, hoursLater(25), limit)).toMatchObject({ sent: 1, deferred: 0 });
    expect(tried).toEqual(["ana", "ben", "cal"]);
  });

  it("stops trying once the email service says the quota is used up", async () => {
    await newWinFor("ana", "ben", "cal");
    const first = sender(2, new QuotaExceededError("quota used up"));
    expect(await sendDailyDigests(db(), first.send, hoursLater(1))).toEqual({ sent: 1, failed: [], deferred: 2 });
    expect(first.tried).toEqual(["ana", "ben"]);

    const second = sender();
    expect(await sendDailyDigests(db(), second.send, hoursLater(25))).toMatchObject({ sent: 2 });
    expect(second.tried).toEqual(["ben", "cal"]);
  });

  it("doesn't send a backlog to someone who turns the digest back on", async () => {
    await newWinFor("ana");
    await setDailyDigest(db(), "ana", false);
    await sendDailyDigests(db(), async () => {}, hoursLater(1));
    await setDailyDigest(db(), "ana", true);
    expect(await sendDailyDigests(db(), async () => {}, hoursLater(72))).toMatchObject({ sent: 0 });
  });
});

describe("getAnniversaries", () => {
  /** A Masters win for the featured golfer, decided on the given day. */
  function mastersWin(label: string, endOn: string, extra: Partial<Win> = {}): Win {
    const template = fixtures.wins.find((w) => w.honour === "fixture-masters")!;
    return {
      ...template,
      id: `fixture-golfer:fixture-masters:${label}`,
      editionId: `fixture-masters:${label}`,
      label,
      year: Number(label),
      endOn,
      ...extra,
    };
  }

  it("finds trophies won on this day and the next few, nearest first", async () => {
    await syncContent(
      db(),
      withWins(mastersWin("2011", "2011-04-10"), mastersWin("2015", "2015-04-12"), mastersWin("2016", "2016-05-01")),
      { now: NOW },
    );
    const found = await getAnniversaries(db(), { year: 2026, month: 4, day: 10 }, { days: 7 });
    expect(found.map((a) => [a.label, a.daysAhead, a.yearsAgo])).toEqual([
      ["2011", 0, 15],
      ["2015", 2, 11],
    ]);
    expect(found[0]).toMatchObject({ winner: { id: "fixture-golfer" }, through: null });
  });

  it("looks ahead across New Year", async () => {
    await syncContent(db(), withWins(mastersWin("2011", "2011-01-02")), { now: NOW });
    const [found] = await getAnniversaries(db(), { year: 2026, month: 12, day: 30 }, { days: 7 });
    expect(found).toMatchObject({ label: "2011", daysAhead: 3, yearsAgo: 16 });
  });

  it("leaves out vacated wins and champions who aren't featured", async () => {
    await syncContent(
      db(),
      withWins(mastersWin("2011", "2011-04-10", { status: "vacated" }), bowlWin("2011", { endOn: "2011-04-10" })),
      { now: NOW },
    );
    expect(await getAnniversaries(db(), { year: 2026, month: 4, day: 10 })).toEqual([]);
  });
});
