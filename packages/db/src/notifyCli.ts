/**
 * The notification job: fans out new wins to followers, then sends daily digests.
 * Safe to run as often as you like; a scheduler would run it every hour.
 *
 *   pnpm notifications:run
 *
 * There's no email service yet, so digests go to outbox/ at the repository root as .eml files,
 * which open in any mail app.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createDb } from "./client";
import { renderDigest, toEml } from "./digestEmail";
import { fanOutEvents, sendDailyDigests } from "./notifications";

const outbox = resolve(dirname(fileURLToPath(import.meta.url)), "../../../outbox");
const siteUrl = (process.env.SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3100").replace(/\/$/, "");
const now = new Date();
const day = now.toISOString().slice(0, 10);

const { db, sql } = createDb();
try {
  const fanned = await fanOutEvents(db, now);
  const sent = await sendDailyDigests(
    db,
    async (batch) => {
      mkdirSync(join(outbox, day), { recursive: true });
      const eml = toEml(renderDigest(batch, siteUrl), "Champions <digest@champions.test>", now);
      writeFileSync(join(outbox, day, `${batch.userId}.eml`), eml);
    },
    now,
  );
  console.log(`Fan-out: ${fanned.events} new events, ${fanned.notifications} notifications.`);
  console.log(`Digests: ${sent} written to outbox/${day}/`);
} finally {
  await sql.end();
}
