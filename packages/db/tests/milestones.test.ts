import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import { milestonesFromEnv, renderMilestoneAlert, sendMilestoneAlert } from "../src/milestones";
import * as t from "../src/schema";

// Its own database, so this file can run alongside the other database tests.
const TEST_DATABASE = "champions_milestones_test";
const adminUrl = databaseUrl();

let handle: ReturnType<typeof createDb>;
const db = () => handle.db;

const NOW = new Date("2026-06-30T12:00:00Z");

const addUsers = (howMany: number, from = 0) =>
  db()
    .insert(t.user)
    .values(
      Array.from({ length: howMany }, (_, i) => {
        const id = `user-${from + i}`;
        return { id, name: id, email: `${id}@example.test` };
      }),
    );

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
  await db().delete(t.accountMilestone);
});

afterAll(async () => {
  await handle.sql.end();
});

describe("account milestones", () => {
  const send = vi.fn(async (_accounts: number) => {});
  const run = () => sendMilestoneAlert(db(), send, [2, 4], NOW);

  beforeEach(() => send.mockClear());

  it("says nothing below the first milestone", async () => {
    await addUsers(1);

    expect(await run()).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });

  it("tells once when a milestone is reached, then again at the next", async () => {
    await addUsers(2);
    expect(await run()).toEqual([2]);
    expect(await run()).toEqual([]);

    await addUsers(2, 2);
    expect(await run()).toEqual([4]);
    expect(send.mock.calls).toEqual([[2], [4]]);
  });

  it("sends one email when several are passed at once", async () => {
    await addUsers(5);

    expect(await run()).toEqual([2, 4]);
    expect(send.mock.calls).toEqual([[5]]);
  });

  it("tries again after a failed email", async () => {
    await addUsers(2);
    send.mockRejectedValueOnce(new Error("refused"));

    await expect(run()).rejects.toThrow("refused");
    expect(await run()).toEqual([2]);
  });

  it("doesn't repeat itself when accounts are deleted and the count is reached again", async () => {
    await addUsers(2);
    await run();
    await db().delete(t.user);
    await addUsers(2);

    expect(await run()).toEqual([]);
  });
});

describe("milestone settings", () => {
  it("is off without an address", () => {
    expect(milestonesFromEnv({ ALERT_MILESTONES: "5" })).toBeNull();
  });

  it("tells at 10 and 100 unless told otherwise", () => {
    expect(milestonesFromEnv({ ALERT_EMAIL: "a@b.test", ALERT_MILESTONES: "" })).toEqual({
      to: "a@b.test",
      thresholds: [10, 100],
    });
  });

  it("ignores anything that isn't a positive whole number", () => {
    const settings = milestonesFromEnv({ ALERT_EMAIL: "a@b.test", ALERT_MILESTONES: " 5, 0, -1, 2.5, many, 50," });
    expect(settings?.thresholds).toEqual([5, 50]);
  });

  it("writes an email holding only the count", () => {
    expect(renderMilestoneAlert("a@b.test", 10)).toMatchObject({
      to: "a@b.test",
      subject: "Champions has reached 10 accounts",
      text: "Champions has reached 10 accounts.",
    });
  });
});
