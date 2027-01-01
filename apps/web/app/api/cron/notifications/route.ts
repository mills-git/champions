import {
  type Db,
  deleteExpiredRateLimits,
  deleteExpiredSessions,
  deleteOldActiveDays,
  emailSettingsFromEnv,
  type EmailSettings,
  fanOutEvents,
  milestonesFromEnv,
  renderDigest,
  renderMilestoneAlert,
  sendDailyDigests,
  sendMilestoneAlert,
  sendWithResend,
  unsubscribeUrl,
} from "@champions/db";
import { safeEqual } from "@/lib/access";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

/** A failure is logged and tried again tomorrow, rather than holding up the rest of the job. */
async function alertMilestones(db: Db, settings: EmailSettings | null, now: Date) {
  const milestones = milestonesFromEnv();
  if (!milestones) return "off";
  if (!settings) return "email not set up";
  try {
    const send = (accounts: number) => sendWithResend(renderMilestoneAlert(milestones.to, accounts), settings);
    return await sendMilestoneAlert(db, send, milestones.thresholds, now);
  } catch (error) {
    console.error("[notifications] milestone alert failed:", error);
    return "failed";
  }
}

/**
 * The daily job (notifications and any account milestone alert, then clearing out expired sessions, rate limit counts and old active days), called by Vercel Cron (see vercel.json). It sits outside the site
 * password, so it's protected by CRON_SECRET instead, which Vercel sends as a bearer token.
 * Every call writes one log line, so runs can be found in Vercel's runtime logs.
 */
export async function GET(request: Request) {
  const caller = request.headers.get("user-agent") ?? "unknown caller";
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[notifications] not run: CRON_SECRET isn't set for this deployment");
    return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  const given = request.headers.get("authorization") ?? "";
  if (!safeEqual(given, `Bearer ${secret}`)) {
    console.warn(`[notifications] refused ${caller}: ${given ? "wrong secret" : "no secret"}`);
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }

  const started = Date.now();
  try {
    const db = getDb();
    const now = new Date();
    const fanned = await fanOutEvents(db, now);

    // Without email, digests wait rather than being marked as sent.
    const settings = emailSettingsFromEnv();
    const siteUrl = (process.env.SITE_URL ?? process.env.BETTER_AUTH_URL ?? new URL(request.url).origin).replace(
      /\/$/,
      "",
    );
    // Before the digests, so it isn't left waiting on the daily email limit.
    const milestones = await alertMilestones(db, settings, now);
    const digests = settings
      ? await sendDailyDigests(
          db,
          (batch) => {
            const unsubscribe = unsubscribeUrl(siteUrl, batch.userId, settings.unsubscribeSecret);
            return sendWithResend(renderDigest(batch, siteUrl, unsubscribe), settings);
          },
          now,
        )
      : null;
    for (const { userId, reason } of digests?.failed ?? []) {
      console.error(`[notifications] digest for user ${userId} failed: ${reason}`);
    }

    const expiredSessions = await deleteExpiredSessions(db, now);
    const expiredRateLimits = await deleteExpiredRateLimits(db, now);
    const oldActiveDays = await deleteOldActiveDays(db, now);

    const result = {
      events: fanned.events,
      notifications: fanned.notifications,
      digests: digests
        ? { sent: digests.sent, failed: digests.failed.length, deferred: digests.deferred }
        : "email not set up",
      milestones,
      expiredSessions,
      expiredRateLimits,
      oldActiveDays,
    };
    console.log(`[notifications] run by ${caller} in ${Date.now() - started}ms: ${JSON.stringify(result)}`);
    return Response.json(result);
  } catch (error) {
    console.error(`[notifications] failed after ${Date.now() - started}ms:`, error);
    return Response.json({ error: "The notification job failed; see the logs" }, { status: 500 });
  }
}
