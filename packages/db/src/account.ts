import { eq, getTableColumns } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/**
 * Everything held about a user, one list per table under its database name. Sign-in keys are left out,
 * so a downloaded file can't be used to get into the account.
 */
export async function exportAccount(db: Db, userId: string) {
  const { token: _token, ...sessionColumns } = getTableColumns(t.session);
  const {
    accessToken: _accessToken,
    refreshToken: _refreshToken,
    idToken: _idToken,
    password: _password,
    ...accountColumns
  } = getTableColumns(t.account);

  return {
    user: await db.select().from(t.user).where(eq(t.user.id, userId)),
    session: await db.select(sessionColumns).from(t.session).where(eq(t.session.userId, userId)),
    account: await db.select(accountColumns).from(t.account).where(eq(t.account.userId, userId)),
    idol_choice: await db.select().from(t.idolChoice).where(eq(t.idolChoice.userId, userId)),
    idol_change_log: await db.select().from(t.idolChangeLog).where(eq(t.idolChangeLog.userId, userId)),
    follow: await db.select().from(t.follow).where(eq(t.follow.userId, userId)),
    notification: await db
      .select({ ...getTableColumns(t.notification), winId: t.domainEvent.winId })
      .from(t.notification)
      .innerJoin(t.domainEvent, eq(t.domainEvent.id, t.notification.eventId))
      .where(eq(t.notification.userId, userId)),
    notification_pref: await db.select().from(t.notificationPref).where(eq(t.notificationPref.userId, userId)),
    active_day: await db.select().from(t.activeDay).where(eq(t.activeDay.userId, userId)),
  };
}

/** Every user table cascades from `user`, so this one statement removes it all, or nothing. */
export async function deleteAccount(db: Db, userId: string): Promise<void> {
  await db.delete(t.user).where(eq(t.user.id, userId));
}
