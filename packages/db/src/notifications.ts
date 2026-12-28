import { and, asc, count, desc, eq, gt, gte, inArray, isNull, lte, min, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { honourNameAt } from "@champions/content-schema";
import type { Db } from "./client";
import { withFlag } from "./queries";
import * as t from "./schema";

// ---------------------------------------------------------------------------------------------
// Follows

export type FollowResult = { ok: true } | { ok: false; reason: "unknown-champion" };

export async function setFollow(db: Db, userId: string, entityId: string, following: boolean): Promise<FollowResult> {
  if (!following) {
    await db.delete(t.follow).where(and(eq(t.follow.userId, userId), eq(t.follow.entityId, entityId)));
    return { ok: true };
  }
  const [target] = await db
    .select({ id: t.entity.id })
    .from(t.entity)
    .where(and(eq(t.entity.id, entityId), isNull(t.entity.removedAt)));
  if (!target) return { ok: false, reason: "unknown-champion" };
  await db.insert(t.follow).values({ userId, entityId }).onConflictDoNothing();
  return { ok: true };
}

export async function isFollowing(db: Db, userId: string, entityId: string): Promise<boolean> {
  const [row] = await db
    .select({ entityId: t.follow.entityId })
    .from(t.follow)
    .where(and(eq(t.follow.userId, userId), eq(t.follow.entityId, entityId)));
  return Boolean(row);
}

export async function listFollows(db: Db, userId: string) {
  const rows = await db
    .select({
      entityId: t.entity.id,
      displayName: t.entity.displayName,
      kind: t.entity.kind,
      sportName: t.sport.name,
      /** The country a player represents, or a team is from. */
      country: sql<string | null>`coalesce(${t.person.represents}, ${t.team.country})`,
    })
    .from(t.follow)
    .innerJoin(t.entity, eq(t.entity.id, t.follow.entityId))
    .innerJoin(t.sport, eq(t.sport.id, t.entity.sportId))
    .leftJoin(t.person, eq(t.person.entityId, t.entity.id))
    .leftJoin(t.team, eq(t.team.entityId, t.entity.id))
    .where(and(eq(t.follow.userId, userId), isNull(t.entity.removedAt)))
    .orderBy(asc(t.entity.displayName));
  return rows.map((row) => ({ ...row, country: withFlag(row.country) }));
}

// ---------------------------------------------------------------------------------------------
// Fan-out

/**
 * Gives every follower one notification per new win. A follower of the winner, of the team it
 * was won with, or of a player in it hears about it, but only once, even if they follow several.
 * Safe to run any number of times, and from more than one place at once.
 */
export async function fanOutEvents(db: Db, now = new Date()): Promise<{ events: number; notifications: number }> {
  let events = 0;
  let notifications = 0;
  for (;;) {
    const done = await db.transaction(async (tx) => {
      // Another run skips any event this one holds.
      const [event] = await tx
        .select()
        .from(t.domainEvent)
        .where(isNull(t.domainEvent.fannedOutAt))
        .orderBy(asc(t.domainEvent.id))
        .limit(1)
        .for("update", { skipLocked: true });
      if (!event) return true;

      const [won] = await tx
        .select({
          recipient: t.win.recipientEntityId,
          representing: t.win.representingTeamId,
          removedAt: t.win.removedAt,
        })
        .from(t.win)
        .where(eq(t.win.id, event.winId));
      if (won && !won.removedAt && !event.suppressNotifications) {
        const participants = await tx
          .select({ personId: t.winParticipant.personId })
          .from(t.winParticipant)
          .where(eq(t.winParticipant.winId, event.winId));
        // The order decides which followed champion a notification is filed under.
        const involved = [won.recipient, ...participants.map((p) => p.personId), won.representing].filter(
          (id, index, all): id is string => !!id && all.indexOf(id) === index,
        );
        const followers = await tx
          .select({ userId: t.follow.userId, entityId: t.follow.entityId })
          .from(t.follow)
          .where(inArray(t.follow.entityId, involved));
        const byUser = new Map<string, string>();
        for (const entityId of involved) {
          for (const f of followers)
            if (f.entityId === entityId && !byUser.has(f.userId)) byUser.set(f.userId, entityId);
        }
        if (byUser.size > 0) {
          const inserted = await tx
            .insert(t.notification)
            .values([...byUser].map(([userId, entityId]) => ({ userId, eventId: event.id, entityId, createdAt: now })))
            .onConflictDoNothing()
            .returning({ id: t.notification.id });
          notifications += inserted.length;
        }
      }
      await tx.update(t.domainEvent).set({ fannedOutAt: now }).where(eq(t.domainEvent.id, event.id));
      events++;
      return false;
    });
    if (done) return { events, notifications };
  }
}

// ---------------------------------------------------------------------------------------------
// The inbox

export type TrophyUpdate = {
  id: number;
  createdAt: Date;
  readAt: Date | null;
  /** The honour's name at the time, such as "European Cup" for 1956. */
  honourName: string;
  label: string;
  result: string;
  winner: { id: string; kind: "person" | "team"; displayName: string };
  /** The followed champion this came through, when it isn't the winner: a player in a team's win. */
  through: { id: string; kind: "person" | "team"; displayName: string } | null;
};

const winner = alias(t.entity, "winner");
const followed = alias(t.entity, "followed");

export async function listTrophyUpdates(
  db: Pick<Db, "select">,
  userId: string,
  { limit = 50, onlyIds }: { limit?: number; onlyIds?: number[] } = {},
): Promise<TrophyUpdate[]> {
  const conditions = [eq(t.notification.userId, userId)];
  if (onlyIds) conditions.push(inArray(t.notification.id, onlyIds.length > 0 ? onlyIds : [-1]));
  const rows = await db
    .select({
      id: t.notification.id,
      createdAt: t.notification.createdAt,
      readAt: t.notification.readAt,
      honourId: t.edition.honourId,
      label: t.edition.label,
      year: t.edition.year,
      result: t.win.result,
      winnerId: winner.id,
      winnerKind: winner.kind,
      winnerName: winner.displayName,
      followedId: followed.id,
      followedKind: followed.kind,
      followedName: followed.displayName,
    })
    .from(t.notification)
    .innerJoin(t.domainEvent, eq(t.domainEvent.id, t.notification.eventId))
    .innerJoin(t.win, eq(t.win.id, t.domainEvent.winId))
    .innerJoin(t.edition, eq(t.edition.id, t.win.editionId))
    .innerJoin(winner, eq(winner.id, t.win.recipientEntityId))
    .innerJoin(followed, eq(followed.id, t.notification.entityId))
    .where(and(...conditions))
    .orderBy(desc(t.notification.createdAt), desc(t.notification.id))
    .limit(limit);

  const honourIds = [...new Set(rows.map((r) => r.honourId))];
  const periods =
    honourIds.length > 0
      ? await db.select().from(t.honourNamePeriod).where(inArray(t.honourNamePeriod.honourId, honourIds))
      : [];
  return rows.map((r) => {
    const names = periods.filter((p) => p.honourId === r.honourId);
    return {
      id: r.id,
      createdAt: r.createdAt,
      readAt: r.readAt,
      honourName: names.length > 0 ? honourNameAt(names, r.year) : r.honourId,
      label: r.label,
      result: r.result,
      winner: { id: r.winnerId, kind: r.winnerKind, displayName: r.winnerName },
      through:
        r.followedId === r.winnerId ? null : { id: r.followedId, kind: r.followedKind, displayName: r.followedName },
    };
  });
}

export async function countUnread(db: Db, userId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(t.notification)
    .where(and(eq(t.notification.userId, userId), isNull(t.notification.readAt)));
  return row?.value ?? 0;
}

export async function markAllRead(db: Db, userId: string, now = new Date()) {
  await db
    .update(t.notification)
    .set({ readAt: now })
    .where(and(eq(t.notification.userId, userId), isNull(t.notification.readAt)));
}

// ---------------------------------------------------------------------------------------------
// Preferences

export async function getDailyDigest(db: Db, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ dailyDigest: t.notificationPref.dailyDigest })
    .from(t.notificationPref)
    .where(eq(t.notificationPref.userId, userId));
  // Off until asked for.
  return row?.dailyDigest ?? false;
}

export async function setDailyDigest(db: Db, userId: string, dailyDigest: boolean, now = new Date()) {
  await db
    .insert(t.notificationPref)
    .values({ userId, dailyDigest, updatedAt: now })
    .onConflictDoUpdate({ target: t.notificationPref.userId, set: { dailyDigest, updatedAt: now } });
}

/** For the unsubscribe link. An update, so a link that outlives its account does nothing. */
export async function turnOffDigest(db: Db, userId: string, now = new Date()) {
  await db
    .update(t.notificationPref)
    .set({ dailyDigest: false, updatedAt: now })
    .where(eq(t.notificationPref.userId, userId));
}

// ---------------------------------------------------------------------------------------------
// The daily digest

const HOUR = 60 * 60 * 1000;
/** At most one digest a day, even if the job runs more often. */
const DIGEST_GAP_HOURS = 20;
/** No backlog after turning the digest back on, but long enough for tomorrow's run to retry today's. */
const DIGEST_LOOKBACK_HOURS = 72;
/** Resend's free plan. */
const DAILY_EMAIL_LIMIT = 100;

export type DigestBatch = { userId: string; name: string; email: string; updates: TrophyUpdate[] };

export type DigestResult = {
  sent: number;
  failed: { userId: string; reason: string }[];
  /** Left for a later run, because of the email quota. */
  deferred: number;
};

/** The email service won't take any more for now, so trying the rest is pointless. */
export class QuotaExceededError extends Error {}

/** Error messages end up in logs, which mustn't hold anyone's address. */
export function redactEmails(text: string): string {
  return text.replace(/[^\s"'<>()]+@[^\s"'<>()]+/g, "[email]");
}

/**
 * Collects each opted-in user's trophy updates since their last digest, and marks them as sent.
 * `send` runs inside the same transaction, so if sending fails, nothing is marked for that user
 * and the next run tries again. Everyone else still gets theirs, up to the daily limit.
 */
export async function sendDailyDigests(
  db: Db,
  send: (batch: DigestBatch) => Promise<void>,
  now = new Date(),
  { dailyLimit = DAILY_EMAIL_LIMIT }: { dailyLimit?: number } = {},
): Promise<DigestResult> {
  const since = new Date(now.getTime() - DIGEST_LOOKBACK_HOURS * HOUR);
  const unsent = and(isNull(t.notification.digestedAt), gt(t.notification.createdAt, since));
  // Longest waiting first, so whoever was left out last time goes first.
  const pending = await db
    .select({ userId: t.notification.userId })
    .from(t.notification)
    .innerJoin(t.notificationPref, eq(t.notificationPref.userId, t.notification.userId))
    .where(
      and(
        unsent,
        eq(t.notificationPref.dailyDigest, true),
        or(
          isNull(t.notificationPref.lastDigestAt),
          lte(t.notificationPref.lastDigestAt, new Date(now.getTime() - DIGEST_GAP_HOURS * HOUR)),
        ),
      ),
    )
    .groupBy(t.notification.userId)
    .orderBy(asc(min(t.notification.createdAt)), asc(t.notification.userId));

  const midnight = new Date(now);
  midnight.setUTCHours(0, 0, 0, 0);
  const [today] = await db
    .select({ value: count() })
    .from(t.notificationPref)
    .where(gte(t.notificationPref.lastDigestAt, midnight));
  const budget = dailyLimit - (today?.value ?? 0);

  const result: DigestResult = { sent: 0, failed: [], deferred: 0 };
  for (const [index, { userId }] of pending.entries()) {
    if (result.sent >= budget) {
      result.deferred = pending.length - index;
      break;
    }
    try {
      if (await sendDigest(db, userId, send, since, now)) result.sent++;
    } catch (error) {
      if (error instanceof QuotaExceededError) {
        result.deferred = pending.length - index;
        break;
      }
      const reason = error instanceof Error ? error.message : String(error);
      result.failed.push({ userId, reason: redactEmails(reason) });
    }
  }
  return result;
}

/** One user's digest, in its own transaction. False if there turns out to be nothing to send. */
async function sendDigest(
  db: Db,
  userId: string,
  send: (batch: DigestBatch) => Promise<void>,
  since: Date,
  now: Date,
): Promise<boolean> {
  return db.transaction(async (tx) => {
    // Locks the user's preference row, so two runs can't both send.
    const [pref] = await tx
      .select()
      .from(t.notificationPref)
      .where(eq(t.notificationPref.userId, userId))
      .for("update");
    if (!pref?.dailyDigest) return false;
    if (pref.lastDigestAt && now.getTime() - pref.lastDigestAt.getTime() < DIGEST_GAP_HOURS * HOUR) return false;

    const ids = await tx
      .select({ id: t.notification.id })
      .from(t.notification)
      .where(
        and(eq(t.notification.userId, userId), isNull(t.notification.digestedAt), gt(t.notification.createdAt, since)),
      );
    if (ids.length === 0) return false;
    const [person] = await tx
      .select({ name: t.user.name, email: t.user.email })
      .from(t.user)
      .where(eq(t.user.id, userId));
    if (!person) return false;

    const updates = await listTrophyUpdates(tx, userId, { onlyIds: ids.map((r) => r.id), limit: 200 });
    await send({ userId, name: person.name, email: person.email, updates });
    await tx
      .update(t.notification)
      .set({ digestedAt: now })
      .where(
        inArray(
          t.notification.id,
          ids.map((r) => r.id),
        ),
      );
    await tx.update(t.notificationPref).set({ lastDigestAt: now }).where(eq(t.notificationPref.userId, userId));
    return true;
  });
}
