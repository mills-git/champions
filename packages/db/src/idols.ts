import { and, asc, count, desc, eq, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/**
 * Rules that protect idol rankings from manipulation. The site uses the public values, which
 * come from the plan. The private ones switch every rule off, and are the default for scripts and tests.
 */
export type IdolRules = {
  /** Only accounts with a verified email count. */
  verifiedOnly: boolean;
  /** Accounts younger than this don't count, so a burst of new accounts can't swing a ranking. */
  minAccountAgeHours: number;
  /** How long someone must wait after choosing before changing their idol again. */
  changeCooldownDays: number;
  /** Rankings stay hidden until this many counted idols have been chosen. */
  minVotesToShow: number;
};

export const PRIVATE_RULES: IdolRules = {
  verifiedOnly: false,
  minAccountAgeHours: 0,
  changeCooldownDays: 0,
  minVotesToShow: 0,
};

export const PUBLIC_RULES: IdolRules = {
  verifiedOnly: true,
  minAccountAgeHours: 24,
  changeCooldownDays: 3,
  minVotesToShow: 0,
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type CurrentIdol = { entityId: string; displayName: string; kind: "person" | "team"; chosenAt: Date };

export async function getIdol(db: Db, userId: string): Promise<CurrentIdol | null> {
  const [row] = await db
    .select({
      entityId: t.idolChoice.entityId,
      displayName: t.entity.displayName,
      kind: t.entity.kind,
      chosenAt: t.idolChoice.chosenAt,
    })
    .from(t.idolChoice)
    .innerJoin(t.entity, eq(t.entity.id, t.idolChoice.entityId))
    .where(eq(t.idolChoice.userId, userId));
  return row ?? null;
}

export type ChooseIdolResult =
  | { ok: true; changed: boolean }
  | { ok: false; reason: "unknown-champion" }
  | { ok: false; reason: "too-soon"; nextChangeAt: Date };

/**
 * Sets a user's idol, or clears it when `entityId` is null. Every real change is logged.
 * Only players can be idols; teams are followed instead.
 * Choosing for the first time is never limited; the cooldown applies to changes after that.
 */
export async function chooseIdol(
  db: Db,
  userId: string,
  entityId: string | null,
  { now = new Date(), rules = PRIVATE_RULES }: { now?: Date; rules?: IdolRules } = {},
): Promise<ChooseIdolResult> {
  return db.transaction(async (tx) => {
    // One change at a time per user, so two quick clicks can't both pass the cooldown.
    await tx.execute(sql`select 1 from ${t.user} where ${t.user.id} = ${userId} for update`);

    if (entityId !== null) {
      const [target] = await tx
        .select({ id: t.entity.id })
        .from(t.entity)
        .where(and(eq(t.entity.id, entityId), eq(t.entity.kind, "person"), isNull(t.entity.removedAt)));
      if (!target) return { ok: false, reason: "unknown-champion" };
    }

    const [current] = await tx.select().from(t.idolChoice).where(eq(t.idolChoice.userId, userId));
    const from = current?.entityId ?? null;
    if (from === entityId) return { ok: true, changed: false };

    if (current && rules.changeCooldownDays > 0) {
      const nextChangeAt = new Date(current.chosenAt.getTime() + rules.changeCooldownDays * DAY);
      if (now < nextChangeAt) return { ok: false, reason: "too-soon", nextChangeAt };
    }

    if (entityId === null) {
      await tx.delete(t.idolChoice).where(eq(t.idolChoice.userId, userId));
    } else {
      await tx
        .insert(t.idolChoice)
        .values({ userId, entityId, chosenAt: now })
        .onConflictDoUpdate({ target: t.idolChoice.userId, set: { entityId, chosenAt: now } });
    }
    await tx.insert(t.idolChangeLog).values({ userId, fromEntityId: from, toEntityId: entityId, changedAt: now });
    return { ok: true, changed: true };
  });
}

export type IdolRanking = {
  rank: number;
  entityId: string;
  displayName: string;
  kind: "person" | "team";
  sportId: string;
  sportName: string;
  count: number;
};

export type IdolRankings = {
  /** Counted idols across the ranking, whether or not it is shown. */
  total: number;
  /** False while `total` is below the rules' threshold; `rows` is then empty. */
  shown: boolean;
  rows: IdolRanking[];
};

/** Champions ranked by how many people chose them, overall or within one sport. */
export async function getIdolRankings(
  db: Db,
  { sportId, now = new Date(), rules = PRIVATE_RULES }: { sportId?: string; now?: Date; rules?: IdolRules } = {},
): Promise<IdolRankings> {
  const conditions = [isNull(t.entity.removedAt)];
  if (sportId) conditions.push(eq(t.entity.sportId, sportId));
  if (rules.verifiedOnly) conditions.push(eq(t.user.emailVerified, true));
  if (rules.minAccountAgeHours > 0) {
    conditions.push(lte(t.user.createdAt, new Date(now.getTime() - rules.minAccountAgeHours * HOUR)));
  }
  // Ignore choices dated after `now`, so a ranking can be worked out as of any moment.
  conditions.push(lte(t.idolChoice.chosenAt, now));

  const votes = count(t.idolChoice.userId);
  const grouped = await db
    .select({
      entityId: t.entity.id,
      displayName: t.entity.displayName,
      kind: t.entity.kind,
      sportId: t.sport.id,
      sportName: t.sport.name,
      count: votes,
    })
    .from(t.idolChoice)
    .innerJoin(t.user, eq(t.user.id, t.idolChoice.userId))
    .innerJoin(t.entity, eq(t.entity.id, t.idolChoice.entityId))
    .innerJoin(t.sport, eq(t.sport.id, t.entity.sportId))
    .where(and(...conditions))
    .groupBy(t.entity.id, t.sport.id)
    .orderBy(desc(votes), asc(t.entity.displayName));

  const total = grouped.reduce((sum, row) => sum + row.count, 0);
  if (total < rules.minVotesToShow) return { total, shown: false, rows: [] };

  // Equal counts share a rank, and the next rank skips past them: 1, 1, 3.
  const rows = grouped.map((row) => ({
    ...row,
    rank: grouped.findIndex((other) => other.count === row.count) + 1,
  }));
  return { total, shown: true, rows };
}
