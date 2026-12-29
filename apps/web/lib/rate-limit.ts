import { createHmac } from "node:crypto";
import { consumeRateLimit, type RateLimitRule } from "@champions/db";
import { getDb } from "./db";

/** Every limit on the site. `window` is in seconds. */
export const LIMITS = {
  signIn: { window: 60, max: 10 },
  /** Following and choosing an idol share this one. */
  follow: { window: 60, max: 60 },
  digest: { window: 60, max: 20 },
  deleteAccount: { window: 600, max: 5 },
  exportData: { window: 600, max: 5 },
  unlock: { window: 600, max: 10 },
} satisfies Record<string, RateLimitRule>;

/** Hashed with the site's secret, so the database never holds a visitor's address or user id. */
function hashed(key: string): string {
  return createHmac("sha256", process.env.BETTER_AUTH_SECRET ?? "champions")
    .update(key)
    .digest("base64url");
}

export function consume(key: string, rule: RateLimitRule) {
  return consumeRateLimit(getDb(), hashed(key), rule, new Date());
}

/** Counts one try by this user or address, and says whether it may go ahead. */
export async function withinLimit(action: keyof typeof LIMITS, who: string): Promise<boolean> {
  return (await consume(`${action}|${who}`, LIMITS[action])).allowed;
}
