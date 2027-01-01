import { count } from "drizzle-orm";
import type { Db } from "./client";
import type { DigestEmail } from "./digestEmail";
import * as t from "./schema";

const DEFAULT_MILESTONES = "10,100";

export type MilestoneSettings = { to: string; thresholds: number[] };

/** Who to tell, and at which account counts, or null when nobody has asked to be told. */
export function milestonesFromEnv(env: Record<string, string | undefined> = process.env): MilestoneSettings | null {
  const to = env.ALERT_EMAIL?.trim();
  if (!to) return null;
  const thresholds = (env.ALERT_MILESTONES?.trim() || DEFAULT_MILESTONES)
    .split(",")
    .map(Number)
    .filter((value) => Number.isInteger(value) && value > 0);
  return { to, thresholds };
}

/** Holds a count only, so nothing about any account leaves the site. */
export function renderMilestoneAlert(to: string, accounts: number): DigestEmail {
  const total = accounts === 1 ? "1 account" : `${accounts} accounts`;
  const subject = `Champions has reached ${total}`;
  const text = `${subject}.`;
  return { to, subject, text, html: `<p>${text}</p>`, headers: {} };
}

/**
 * Tells the maintainer once about any milestones newly passed, with one email however many there are.
 * They're recorded only after sending, so a failed email is tried again on the next run.
 * Returns the milestones recorded.
 */
export async function sendMilestoneAlert(
  db: Db,
  send: (accounts: number) => Promise<void>,
  thresholds: number[],
  now: Date,
): Promise<number[]> {
  const [row] = await db.select({ accounts: count() }).from(t.user);
  const accounts = row!.accounts;
  const told = new Set((await db.select().from(t.accountMilestone)).map((milestone) => milestone.threshold));
  const passed = [...new Set(thresholds)].filter((threshold) => threshold <= accounts && !told.has(threshold));
  if (passed.length === 0) return [];

  await send(accounts);
  await db
    .insert(t.accountMilestone)
    .values(passed.map((threshold) => ({ threshold, sentAt: now })))
    .onConflictDoNothing();
  return passed;
}
