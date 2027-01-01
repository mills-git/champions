/**
 * The notification job: fans out new wins to followers, then sends daily digests.
 * Safe to run as often as you like; a scheduler would run it every hour.
 *
 *   pnpm notifications:run
 *
 * With RESEND_API_KEY, DIGEST_FROM and BETTER_AUTH_SECRET set, digests are emailed. Without them they go to outbox/
 * at the repository root as .eml files, which open in any mail app.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createDb } from "./client";
import { emailSettingsFromEnv, renderDigest, sendWithResend, toEml } from "./digestEmail";
import { fanOutEvents, sendDailyDigests } from "./notifications";
import { requireDatabaseOrExit } from "./reachable";
import { unsubscribeUrl } from "./unsubscribe";

const outbox = resolve(dirname(fileURLToPath(import.meta.url)), "../../../outbox");
const siteUrl = (process.env.SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3100").replace(/\/$/, "");
const now = new Date();
const day = now.toISOString().slice(0, 10);
const settings = emailSettingsFromEnv();
// Links in the outbox only need to work against a local site, which has the same secret if one is set.
const secret = settings?.unsubscribeSecret ?? process.env.BETTER_AUTH_SECRET ?? "local-outbox-only";

await requireDatabaseOrExit();
const { db, sql } = createDb();
try {
  const fanned = await fanOutEvents(db, now);
  const { sent, failed, deferred } = await sendDailyDigests(
    db,
    async (batch) => {
      const email = renderDigest(batch, siteUrl, unsubscribeUrl(siteUrl, batch.userId, secret));
      if (settings) return sendWithResend(email, settings);
      mkdirSync(join(outbox, day), { recursive: true });
      writeFileSync(join(outbox, day, `${batch.userId}.eml`), toEml(email, "Champions <digest@champions.test>", now));
    },
    now,
  );
  console.log(`Fan-out: ${fanned.events} new events, ${fanned.notifications} notifications.`);
  console.log(settings ? `Digests: ${sent} emailed.` : `Digests: ${sent} written to outbox/${day}/`);
  if (deferred) console.log(`${deferred} left for a later run by the email limit.`);
  for (const { userId, reason } of failed) console.error(`Digest for user ${userId} failed: ${reason}`);
  if (failed.length) process.exitCode = 1;
} finally {
  await sql.end();
}
