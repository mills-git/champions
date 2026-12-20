import { emailSettingsFromEnv, fanOutEvents, renderDigest, sendDailyDigests, sendWithResend } from "@champions/db";
import { safeEqual } from "@/lib/access";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * The daily notification job, called by Vercel Cron (see vercel.json). It sits outside the site
 * password, so it's protected by CRON_SECRET instead, which Vercel sends as a bearer token.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  const given = request.headers.get("authorization") ?? "";
  if (!safeEqual(given, `Bearer ${secret}`)) return Response.json({ error: "Unauthorised" }, { status: 401 });

  const db = getDb();
  const now = new Date();
  const fanned = await fanOutEvents(db, now);

  // Without email, digests wait rather than being marked as sent.
  const settings = emailSettingsFromEnv();
  const siteUrl = (process.env.SITE_URL ?? process.env.BETTER_AUTH_URL ?? new URL(request.url).origin).replace(/\/$/, "");
  const digests = settings
    ? await sendDailyDigests(db, (batch) => sendWithResend(renderDigest(batch, siteUrl), settings), now)
    : null;

  return Response.json({ events: fanned.events, notifications: fanned.notifications, digests: digests ?? "email not set up" });
}
