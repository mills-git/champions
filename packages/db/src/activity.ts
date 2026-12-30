import { count, countDistinct, gte, lt } from "drizzle-orm";
import type { Db } from "./client";
import type { CalendarDay } from "./onThisDay";
import * as t from "./schema";

/** Long enough to compare a month with the same one a year earlier. */
const KEPT_MONTHS = 13;

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** The date `back` days before `day`. */
const daysBefore = ({ year, month, day }: CalendarDay, back: number) => new Date(Date.UTC(year, month - 1, day - back));

export async function recordActiveDay(db: Db, userId: string, day: CalendarDay): Promise<void> {
  await db
    .insert(t.activeDay)
    .values({ userId, day: isoDate(daysBefore(day, 0)) })
    .onConflictDoNothing();
}

export type ActiveUsers = {
  daily: number;
  weekly: number;
  monthly: number;
  accounts: number;
  newAccounts: number;
};

/** Totals only. Each window ends on `today` and includes it: 1, 7 and 30 days. */
export async function getActiveUsers(db: Db, today: CalendarDay): Promise<ActiveUsers> {
  const activeOver = async (days: number) => {
    const [row] = await db
      .select({ users: countDistinct(t.activeDay.userId) })
      .from(t.activeDay)
      .where(gte(t.activeDay.day, isoDate(daysBefore(today, days - 1))));
    return row!.users;
  };
  const [accounts] = await db.select({ users: count() }).from(t.user);
  const [newAccounts] = await db
    .select({ users: count() })
    .from(t.user)
    .where(gte(t.user.createdAt, daysBefore(today, 29)));

  return {
    daily: await activeOver(1),
    weekly: await activeOver(7),
    monthly: await activeOver(30),
    accounts: accounts!.users,
    newAccounts: newAccounts!.users,
  };
}

export async function deleteOldActiveDays(db: Db, now: Date): Promise<number> {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - KEPT_MONTHS);
  const deleted = await db
    .delete(t.activeDay)
    .where(lt(t.activeDay.day, isoDate(cutoff)))
    .returning({ day: t.activeDay.day });
  return deleted.length;
}
