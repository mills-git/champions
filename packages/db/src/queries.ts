import { and, asc, desc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import {
  countsTowardTotal,
  flagCode,
  type FlagCode,
  honourNameAt,
  resolveHonourFamily,
} from "@champions/content-schema";
import { getEditionTrophy } from "./cabinet";
import type { Db } from "./client";
import * as t from "./schema";

export type HonourEdition = {
  winId: string;
  /** The honour this edition belongs to, which can be an earlier name in a renamed family. */
  honourId: string;
  label: string;
  year: number;
  /** The day it was decided, as an ISO date, where known. */
  endOn: string | null;
  /** The name at the time, such as "European Cup" for a 1956 win. */
  nameAtTime: string;
  status: (typeof t.winStatus.enumValues)[number];
  /** "winner" for most honours, or a placing such as "bronze" for a medal. */
  result: string;
  note: string | null;
  counted: boolean;
  /** A player's club when the trophy was won by a team. */
  through: string | null;
};

export type HonourGroup = {
  honourId: string;
  name: string;
  tier: number;
  category: (typeof t.honourCategory.enumValues)[number];
  objectKinds: string[];
  count: number;
  editions: HonourEdition[];
};

export type WinRow = {
  winId: string;
  honourId: string;
  tier: number;
  category: HonourGroup["category"];
  label: string;
  year: number;
  endOn: string | null;
  status: HonourEdition["status"];
  result: string;
  note: string | null;
  supersededByWinId: string | null;
  through: string | null;
};

type HonourMeta = {
  names: Map<string, { name: string; fromYear: number | null; toYear: number | null }[]>;
  lineage: { from: string; to: string; countsToward: boolean }[];
  designKinds: Map<string, string[]>;
};

/** Groups wins into one row per honour family, so a renamed competition reads as one line. */
export function groupHonours(rows: WinRow[], meta: HonourMeta): HonourGroup[] {
  const groups = new Map<string, HonourGroup>();

  for (const row of rows) {
    const family = resolveHonourFamily(row.honourId, meta.lineage);
    const familyNames = meta.names.get(family) ?? [];
    const ownNames = meta.names.get(row.honourId) ?? familyNames;
    const group = groups.get(family) ?? {
      honourId: family,
      name: honourNameAt(familyNames, new Date().getFullYear()),
      tier: row.tier,
      category: row.category,
      objectKinds: meta.designKinds.get(family) ?? [],
      count: 0,
      editions: [],
    };
    const counted = countsTowardTotal({
      status: row.status,
      supersededBy: row.supersededByWinId ?? undefined,
    });
    group.editions.push({
      winId: row.winId,
      honourId: row.honourId,
      label: row.label,
      year: row.year,
      endOn: row.endOn,
      nameAtTime: honourNameAt(ownNames, row.year),
      status: row.status,
      result: row.result,
      note: row.note,
      counted,
      through: row.through,
    });
    if (counted) group.count += 1;
    groups.set(family, group);
  }

  for (const group of groups.values()) group.editions.sort((a, b) => b.year - a.year);
  return [...groups.values()].sort((a, b) => a.tier - b.tier || b.count - a.count || a.name.localeCompare(b.name));
}

export async function loadHonourMeta(db: Db): Promise<HonourMeta> {
  const [lineage, namePeriods, designs] = await Promise.all([
    db.select().from(t.honourLineage),
    db.select().from(t.honourNamePeriod),
    db
      .selectDistinct({ honourId: t.trophyDesign.honourId, objectKind: t.trophyDesign.objectKind })
      .from(t.trophyDesign)
      .where(isNull(t.trophyDesign.removedAt)),
  ]);

  const names: HonourMeta["names"] = new Map();
  for (const period of namePeriods) {
    names.set(period.honourId, [...(names.get(period.honourId) ?? []), period]);
  }
  const designKinds: HonourMeta["designKinds"] = new Map();
  for (const design of designs) {
    designKinds.set(design.honourId, [...(designKinds.get(design.honourId) ?? []), design.objectKind]);
  }
  return {
    names,
    designKinds,
    lineage: lineage.map((l) => ({ from: l.fromHonourId, to: l.toHonourId, countsToward: l.countsToward })),
  };
}

export async function getFeaturedEntities(db: Db) {
  return db
    .select({
      id: t.entity.id,
      kind: t.entity.kind,
      displayName: t.entity.displayName,
      sportId: t.sport.id,
      sportName: t.sport.name,
      /** The country a player represents, or a team is from. */
      country: sql<string | null>`coalesce(${t.person.represents}, ${t.team.country})`,
    })
    .from(t.entity)
    .innerJoin(t.sport, eq(t.sport.id, t.entity.sportId))
    .leftJoin(t.person, eq(t.person.entityId, t.entity.id))
    .leftJoin(t.team, eq(t.team.entityId, t.entity.id))
    .where(and(eq(t.entity.isFeatured, true), isNull(t.entity.removedAt)))
    .orderBy(asc(t.entity.displayName));
}

export type ChampionSummary = Omit<Awaited<ReturnType<typeof getFeaturedEntities>>[number], "country"> & {
  country: { name: string; code: FlagCode } | null;
  total: number;
  /** Their biggest major honours, such as "15 UEFA Champions League". */
  highlights: { name: string; count: number }[];
};

const HIGHLIGHTS = 2;

export function withFlag(country: string | null): ChampionSummary["country"] {
  const code = country ? flagCode(country) : undefined;
  return country && code ? { name: country, code } : null;
}

/**
 * Every featured champion with their total and headline honours, in two queries rather than one
 * profile query each. Totals use the same rules as the profile pages.
 */
export async function getChampionSummaries(db: Db): Promise<ChampionSummary[]> {
  const featured = await getFeaturedEntities(db);
  const ids = featured.map((entity) => entity.id);
  if (ids.length === 0) return [];

  const columns = {
    winId: t.win.id,
    honourId: t.honour.id,
    tier: t.honour.tier,
    category: t.honour.category,
    label: t.edition.label,
    year: t.edition.year,
    endOn: t.edition.endOn,
    status: t.win.status,
    result: t.win.result,
    note: t.win.note,
    supersededByWinId: t.win.supersededByWinId,
  };
  const [won, shared, meta] = await Promise.all([
    db
      .select({ entityId: t.win.recipientEntityId, ...columns })
      .from(t.win)
      .innerJoin(t.edition, eq(t.edition.id, t.win.editionId))
      .innerJoin(t.honour, eq(t.honour.id, t.edition.honourId))
      .where(and(inArray(t.win.recipientEntityId, ids), isNull(t.win.removedAt))),
    db
      .select({ entityId: t.winParticipant.personId, ...columns })
      .from(t.winParticipant)
      .innerJoin(t.win, eq(t.win.id, t.winParticipant.winId))
      .innerJoin(t.edition, eq(t.edition.id, t.win.editionId))
      .innerJoin(t.honour, eq(t.honour.id, t.edition.honourId))
      .where(and(inArray(t.winParticipant.personId, ids), isNull(t.win.removedAt))),
    loadHonourMeta(db),
  ]);

  const rowsByEntity = new Map<string, Map<string, WinRow>>();
  for (const { entityId, ...row } of [...won, ...shared]) {
    const rows = rowsByEntity.get(entityId) ?? new Map<string, WinRow>();
    rows.set(row.winId, { ...row, through: null });
    rowsByEntity.set(entityId, rows);
  }

  return featured.map((entity) => {
    const honours = groupHonours([...(rowsByEntity.get(entity.id)?.values() ?? [])], meta);
    return {
      ...entity,
      country: withFlag(entity.country),
      total: honours.reduce((sum, group) => sum + group.count, 0),
      highlights: honours
        .filter((group) => group.count > 0)
        .slice(0, HIGHLIGHTS)
        .map((group) => ({ name: group.name, count: group.count })),
    };
  });
}

/** A player's photo with its credit, unless it has been retired or taken down. */
async function getPortrait(db: Db, id: string) {
  const [portrait] = await db
    .select({
      file: t.asset.storageKey,
      alt: t.entityImage.alt,
      focus: t.entityImage.focus,
      author: t.assetRights.attribution,
      licence: t.assetRights.licence,
      licenceUrl: t.entityImage.licenceUrl,
      sourceUrl: t.entityImage.sourceUrl,
    })
    .from(t.entityImage)
    .innerJoin(t.asset, eq(t.asset.id, t.entityImage.assetId))
    .innerJoin(t.assetRights, eq(t.assetRights.assetId, t.asset.id))
    .where(and(eq(t.entityImage.entityId, id), notInArray(t.asset.status, ["retired", "takedown"])));
  return portrait ?? null;
}

export type Portrait = NonNullable<Awaited<ReturnType<typeof getPortrait>>>;

/** Every photo the site may show, for the credits page. */
export async function getPortraitCredits(db: Db) {
  return db
    .select({
      personId: t.entity.id,
      name: t.entity.displayName,
      featured: t.entity.isFeatured,
      author: t.assetRights.attribution,
      licence: t.assetRights.licence,
      licenceUrl: t.entityImage.licenceUrl,
      sourceUrl: t.entityImage.sourceUrl,
    })
    .from(t.entityImage)
    .innerJoin(t.entity, eq(t.entity.id, t.entityImage.entityId))
    .innerJoin(t.asset, eq(t.asset.id, t.entityImage.assetId))
    .innerJoin(t.assetRights, eq(t.assetRights.assetId, t.asset.id))
    .where(and(isNull(t.entity.removedAt), notInArray(t.asset.status, ["retired", "takedown"])))
    .orderBy(asc(t.entity.displayName));
}

export async function getEntityProfile(db: Db, id: string, kind: "person" | "team") {
  const [base] = await db
    .select({
      id: t.entity.id,
      kind: t.entity.kind,
      displayName: t.entity.displayName,
      summary: t.entity.summary,
      sportName: t.sport.name,
    })
    .from(t.entity)
    .innerJoin(t.sport, eq(t.sport.id, t.entity.sportId))
    .where(
      and(eq(t.entity.id, id), eq(t.entity.kind, kind), eq(t.entity.isFeatured, true), isNull(t.entity.removedAt)),
    );
  if (!base) return null;

  const rows = await db
    .select({
      winId: t.win.id,
      honourId: t.honour.id,
      tier: t.honour.tier,
      category: t.honour.category,
      label: t.edition.label,
      year: t.edition.year,
      endOn: t.edition.endOn,
      status: t.win.status,
      result: t.win.result,
      note: t.win.note,
      supersededByWinId: t.win.supersededByWinId,
      recipientId: t.win.recipientEntityId,
      recipientName: t.entity.displayName,
    })
    .from(t.win)
    .innerJoin(t.edition, eq(t.edition.id, t.win.editionId))
    .innerJoin(t.honour, eq(t.honour.id, t.edition.honourId))
    .innerJoin(t.entity, eq(t.entity.id, t.win.recipientEntityId))
    .leftJoin(t.winParticipant, and(eq(t.winParticipant.winId, t.win.id), eq(t.winParticipant.personId, id)))
    .where(
      and(isNull(t.win.removedAt), or(eq(t.win.recipientEntityId, id), sql`${t.winParticipant.personId} is not null`)),
    )
    .orderBy(desc(t.edition.year));

  const winRows: WinRow[] = rows.map((row) => ({
    ...row,
    through: row.recipientId === id ? null : row.recipientName,
  }));
  const honours = groupHonours(winRows, await loadHonourMeta(db));

  const sourceRows = await db
    .selectDistinct({ publisher: t.source.publisher, title: t.source.title, url: t.source.url })
    .from(t.factSource)
    .innerJoin(t.source, eq(t.source.id, t.factSource.sourceId))
    .where(
      or(
        and(eq(t.factSource.factType, kind), eq(t.factSource.factId, id)),
        winRows.length > 0
          ? and(
              eq(t.factSource.factType, "win"),
              inArray(
                t.factSource.factId,
                winRows.map((row) => row.winId),
              ),
            )
          : undefined,
      ),
    );

  const total = honours.reduce((sum, group) => sum + group.count, 0);

  if (kind === "person") {
    const [person] = await db.select().from(t.person).where(eq(t.person.entityId, id));
    const memberships = await db
      .select({
        teamId: t.membership.teamId,
        team: t.entity.displayName,
        // Team pages 404 unless the team is featured and not removed, so only those get a link.
        linkable: sql<boolean>`${t.entity.isFeatured} and ${t.entity.removedAt} is null`,
        fromYear: t.membership.fromYear,
        toYear: t.membership.toYear,
      })
      .from(t.membership)
      .innerJoin(t.entity, eq(t.entity.id, t.membership.teamId))
      .where(eq(t.membership.personId, id))
      .orderBy(asc(t.membership.fromYear));
    return {
      ...base,
      kind: "person" as const,
      country: withFlag(person!.represents),
      portrait: await getPortrait(db, id),
      person: person!,
      memberships,
      honours,
      total,
      sources: sourceRows,
    };
  }

  const [team] = await db.select().from(t.team).where(eq(t.team.entityId, id));
  const managers = await db
    .select()
    .from(t.teamManagerPeriod)
    .where(eq(t.teamManagerPeriod.teamId, id))
    .orderBy(desc(t.teamManagerPeriod.fromYear));
  return {
    ...base,
    kind: "team" as const,
    country: withFlag(team!.country),
    team: team!,
    managers,
    honours,
    total,
    sources: sourceRows,
  };
}

export type EditionWinner = {
  id: string;
  name: string;
  kind: "person" | "team";
  /** Profile pages 404 unless the entity is featured and not removed, so only those get a link. */
  linkable: boolean;
};

/** Everything the edition page shows: one tournament year of one honour, and who won it. */
export async function getEditionPage(db: Db, honourId: string, label: string) {
  const [edition] = await db
    .select({
      id: t.edition.id,
      honourId: t.edition.honourId,
      label: t.edition.label,
      year: t.edition.year,
      endOn: t.edition.endOn,
    })
    .from(t.edition)
    .innerJoin(t.honour, eq(t.honour.id, t.edition.honourId))
    .where(and(eq(t.edition.honourId, honourId), eq(t.edition.label, label), isNull(t.honour.removedAt)));
  if (!edition) return null;

  const linkable = sql<boolean>`${t.entity.isFeatured} and ${t.entity.removedAt} is null`;
  const wins = await db
    .select({
      winId: t.win.id,
      status: t.win.status,
      result: t.win.result,
      note: t.win.note,
      supersededByWinId: t.win.supersededByWinId,
      id: t.entity.id,
      name: t.entity.displayName,
      kind: t.entity.kind,
      linkable,
    })
    .from(t.win)
    .innerJoin(t.entity, eq(t.entity.id, t.win.recipientEntityId))
    .where(and(eq(t.win.editionId, edition.id), isNull(t.win.removedAt)))
    .orderBy(asc(t.entity.displayName));
  if (wins.length === 0) return null;

  const winIds = wins.map((w) => w.winId);
  const [participants, highlights, sources, meta] = await Promise.all([
    db
      .select({
        winId: t.winParticipant.winId,
        id: t.entity.id,
        name: t.entity.displayName,
        kind: t.entity.kind,
        linkable,
        role: t.winParticipant.role,
      })
      .from(t.winParticipant)
      .innerJoin(t.entity, eq(t.entity.id, t.winParticipant.personId))
      .where(inArray(t.winParticipant.winId, winIds))
      .orderBy(asc(t.entity.displayName)),
    db
      .select({
        youtubeId: t.editionHighlight.youtubeId,
        title: t.editionHighlight.title,
        channel: t.editionHighlight.channel,
      })
      .from(t.editionHighlight)
      .where(eq(t.editionHighlight.editionId, edition.id))
      .orderBy(asc(t.editionHighlight.title)),
    db
      .selectDistinct({ publisher: t.source.publisher, title: t.source.title, url: t.source.url })
      .from(t.factSource)
      .innerJoin(t.source, eq(t.source.id, t.factSource.sourceId))
      .where(
        or(
          and(eq(t.factSource.factType, "edition"), eq(t.factSource.factId, edition.id)),
          and(eq(t.factSource.factType, "win"), inArray(t.factSource.factId, winIds)),
        ),
      ),
    loadHonourMeta(db),
  ]);

  const family = resolveHonourFamily(honourId, meta.lineage);
  const names = meta.names.get(honourId) ?? meta.names.get(family) ?? [];
  const trophy = await getEditionTrophy(db, honourId, edition.year, wins);
  return {
    trophy,
    ...edition,
    /** The name when it was played, such as "European Cup" for 1956. */
    honourName: honourNameAt(names, edition.year),
    winners: wins.map(({ winId, ...winner }) => ({
      ...winner,
      winId,
      participants: participants.filter((p) => p.winId === winId),
    })),
    highlights,
    sources,
  };
}
