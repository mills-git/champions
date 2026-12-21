import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { countsTowardTotal, honourNameAt } from "@champions/content-schema";
import type { Db } from "./client";
import type { TrophyUpdate } from "./notifications";
import * as t from "./schema";

export type CalendarDay = { year: number; month: number; day: number };

export type Anniversary = Pick<TrophyUpdate, "honourName" | "label" | "result" | "winner" | "through"> & {
  winId: string;
  /** The day it was won, as an ISO date. */
  on: string;
  yearsAgo: number;
  /** 0 for today, 1 for tomorrow and so on. */
  daysAhead: number;
};

const winner = alias(t.entity, "winner");
const player = alias(t.entity, "player");

/**
 * Trophies won on this day in past years, and on the days just ahead. A win shows if its winner
 * is a featured champion, or if a featured player was part of it: "Lionel Messi won the FIFA
 * World Cup 2022 with Argentina".
 */
export async function getAnniversaries(
  db: Db,
  today: CalendarDay,
  { days = 7, limit = 8 }: { days?: number; limit?: number } = {},
): Promise<Anniversary[]> {
  // Month and day as MMDD, mapped to how many days ahead it falls and in which year.
  const ahead = new Map<number, { offset: number; year: number }>();
  for (let offset = 0; offset < days; offset++) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const key = (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
    if (!ahead.has(key)) ahead.set(key, { offset, year: date.getUTCFullYear() });
  }
  const monthDay = sql<number>`(extract(month from ${t.edition.endOn}) * 100 + extract(day from ${t.edition.endOn}))::int`;

  const rows = await db
    .select({
      winId: t.win.id,
      on: t.edition.endOn,
      year: t.edition.year,
      label: t.edition.label,
      honourId: t.edition.honourId,
      result: t.win.result,
      status: t.win.status,
      supersededBy: t.win.supersededByWinId,
      monthDay,
      winnerId: winner.id,
      winnerKind: winner.kind,
      winnerName: winner.displayName,
      winnerFeatured: winner.isFeatured,
      playerId: player.id,
      playerName: player.displayName,
      playerFeatured: player.isFeatured,
    })
    .from(t.edition)
    .innerJoin(t.win, eq(t.win.editionId, t.edition.id))
    .innerJoin(winner, eq(winner.id, t.win.recipientEntityId))
    .leftJoin(t.winParticipant, eq(t.winParticipant.winId, t.win.id))
    .leftJoin(player, and(eq(player.id, t.winParticipant.personId), isNull(player.removedAt)))
    .where(
      and(
        isNotNull(t.edition.endOn),
        isNull(t.win.removedAt),
        isNull(winner.removedAt),
        inArray(monthDay, [...ahead.keys()]),
      ),
    );

  const byWin = new Map<string, Anniversary>();
  const honourOf = new Map<string, { honourId: string; year: number }>();
  for (const row of rows) {
    if (!row.on || !countsTowardTotal({ status: row.status, supersededBy: row.supersededBy ?? undefined })) continue;
    const winnerRef = { id: row.winnerId, kind: row.winnerKind, displayName: row.winnerName };
    const through =
      !row.winnerFeatured && row.playerFeatured && row.playerId
        ? { id: row.playerId, kind: "person" as const, displayName: row.playerName! }
        : null;
    if (!row.winnerFeatured && !through) continue;
    if (byWin.has(row.winId) && !through) continue;
    const when = ahead.get(row.monthDay) ?? { offset: 0, year: today.year };
    honourOf.set(row.winId, { honourId: row.honourId, year: row.year });
    byWin.set(row.winId, {
      winId: row.winId,
      on: row.on,
      yearsAgo: when.year - Number(row.on.slice(0, 4)),
      daysAhead: when.offset,
      honourName: row.honourId,
      label: row.label,
      result: row.result,
      winner: winnerRef,
      through,
    });
  }

  const found = [...byWin.values()]
    .sort((a, b) => a.daysAhead - b.daysAhead || b.on.localeCompare(a.on))
    .slice(0, limit);

  const honourIds = [...new Set(found.map((a) => honourOf.get(a.winId)!.honourId))];
  const periods =
    honourIds.length > 0
      ? await db.select().from(t.honourNamePeriod).where(inArray(t.honourNamePeriod.honourId, honourIds))
      : [];
  for (const item of found) {
    const { honourId, year } = honourOf.get(item.winId)!;
    const names = periods.filter((p) => p.honourId === honourId);
    if (names.length > 0) item.honourName = honourNameAt(names, year);
  }
  return found;
}
