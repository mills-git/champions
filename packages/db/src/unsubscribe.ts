import { createHmac, timingSafeEqual } from "node:crypto";

/** The prefix means a signature made for anything else with this secret can't be used here. */
const sign = (userId: string, secret: string) =>
  createHmac("sha256", secret).update(`digest-unsubscribe:${userId}`).digest("base64url");

/** A link that turns one user's digest off without signing in. It doesn't expire, as old emails get kept. */
export function unsubscribeUrl(siteUrl: string, userId: string, secret: string): string {
  return `${siteUrl}/api/unsubscribe?${new URLSearchParams({ u: userId, t: sign(userId, secret) })}`;
}

/** The user an unsubscribe link is for, or null if it isn't one we signed. */
export function unsubscribeUserId(params: URLSearchParams, secret: string): string | null {
  const userId = params.get("u");
  if (!userId) return null;
  const given = Buffer.from(params.get("t") ?? "");
  const expected = Buffer.from(sign(userId, secret));
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}
