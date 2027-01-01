/**
 * Fills the local database with test fans, so the Sporting Idol rankings have something to show.
 *
 *   pnpm db:seed-users            adds them (again, replacing any from before)
 *   pnpm db:seed-users --remove   takes them all out
 *
 * Test fans have @seed.champions.test emails, which no real sign-in can have, and removing
 * them removes their idols and change logs too.
 */
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { and, asc, eq, isNull, like } from "drizzle-orm";
import { createDb, type Db } from "./client";
import { chooseIdol, getIdolRankings } from "./idols";
import { requireDatabaseOrExit } from "./reachable";
import * as t from "./schema";

export const SEED_EMAIL_DOMAIN = "seed.champions.test";

/**
 * Fans per player, in alphabetical order of player. Deliberately includes ties, a player
 * with one fan and players with none, so every case shows up in the rankings.
 */
const FANS = [9, 7, 7, 5, 4, 4, 3, 2, 2, 1, 1];

const HOUR = 60 * 60 * 1000;

export async function removeSeedUsers(db: Db) {
  const removed = await db
    .delete(t.user)
    .where(like(t.user.email, `%@${SEED_EMAIL_DOMAIN}`))
    .returning({ id: t.user.id });
  return removed.length;
}

export async function seedUsers(db: Db, now = new Date()) {
  await removeSeedUsers(db);
  const champions = await db
    .select({ id: t.entity.id })
    .from(t.entity)
    .where(and(eq(t.entity.kind, "person"), eq(t.entity.isFeatured, true), isNull(t.entity.removedAt)))
    .orderBy(asc(t.entity.displayName));

  let fan = 0;
  for (const [index, champion] of champions.entries()) {
    for (let n = 0; n < (FANS[index] ?? 0); n++) {
      fan++;
      const id = `seed-fan-${String(fan).padStart(3, "0")}`;
      // Spread sign-ups over the past month; every fifth joined within the last day, so the
      // public rules' minimum account age has something to leave out.
      const ageHours = fan % 5 === 0 ? 2 : 24 * (1 + (fan % 30));
      await db.insert(t.user).values({
        id,
        name: `Test fan ${fan}`,
        email: `${id}@${SEED_EMAIL_DOMAIN}`,
        emailVerified: true,
        createdAt: new Date(now.getTime() - ageHours * HOUR),
      });
      const result = await chooseIdol(db, id, champion.id, { now });
      if (!result.ok) throw new Error(`Couldn't seed ${id}: ${result.reason}`);
    }
  }
  return fan;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await requireDatabaseOrExit();
  const { db, sql } = createDb();
  try {
    if (process.argv.includes("--remove")) {
      console.log(`Removed ${await removeSeedUsers(db)} test fans.`);
    } else {
      const added = await seedUsers(db);
      const { rows } = await getIdolRankings(db);
      console.log(`Added ${added} test fans. Top of the rankings:`);
      for (const row of rows.slice(0, 5)) console.log(`  ${row.rank}. ${row.displayName}: ${row.count}`);
    }
  } finally {
    await sql.end();
  }
}
