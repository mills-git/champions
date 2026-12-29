import { lt, lte, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/** At most `max` tries in each `window` seconds. */
export type RateLimitRule = { window: number; max: number };

export type RateLimitDecision = { allowed: boolean; retryAfter: number | null };

/**
 * Counts one try against `key`. It's a single statement, so tries made at the same moment can't
 * both slip through, and the window is fixed, so refused tries don't make the wait longer.
 */
export async function consumeRateLimit(
  db: Db,
  key: string,
  rule: RateLimitRule,
  now: Date,
): Promise<RateLimitDecision> {
  const windowEnd = new Date(now.getTime() + rule.window * 1000);
  const over = lte(t.rateLimit.expiresAt, now);
  const [row] = await db
    .insert(t.rateLimit)
    .values({ key, count: 1, expiresAt: windowEnd })
    .onConflictDoUpdate({
      target: t.rateLimit.key,
      set: {
        count: sql`case when ${over} then 1 else ${t.rateLimit.count} + 1 end`,
        expiresAt: sql`case when ${over} then ${windowEnd.toISOString()}::timestamptz else ${t.rateLimit.expiresAt} end`,
      },
    })
    .returning();
  if (row!.count <= rule.max) return { allowed: true, retryAfter: null };
  return { allowed: false, retryAfter: Math.ceil((row!.expiresAt.getTime() - now.getTime()) / 1000) };
}

/** Counts whose window has ended are only kept until the daily job runs. */
export async function deleteExpiredRateLimits(db: Db, now: Date): Promise<number> {
  const deleted = await db
    .delete(t.rateLimit)
    .where(lt(t.rateLimit.expiresAt, now))
    .returning({ key: t.rateLimit.key });
  return deleted.length;
}
