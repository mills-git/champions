import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { trophyStillKey } from "@champions/cabinet-layout";
import {
  countsTowardTotal,
  honourNameAt,
  REGION_NAMES,
  REGION_ORDER,
  REGIONS,
  regionParent,
  resolveHonourFamily,
  type Region,
} from "@champions/content-schema";
import { chooseDesign, loadModels } from "./cabinet";
import type { Db } from "./client";
import { loadHonourMeta } from "./queries";
import * as t from "./schema";

export type CompetitionSummary = {
  id: string;
  name: string;
  sportId: string;
  sportName: string;
  region: Region;
  kind: (typeof t.honourKind.enumValues)[number];
  tier: number;
  /** A still of the trophy's model, where one has been made. */
  image: string | null;
  /** How many of the site's champions have a counted win. */
  champions: number;
};

export type CompetitionSport = {
  sportId: string;
  sportName: string;
  regions: { region: Region; name: string; competitions: CompetitionSummary[] }[];
  awards: CompetitionSummary[];
};

const byTierThenName = (a: CompetitionSummary, b: CompetitionSummary) =>
  a.tier - b.tier || a.name.localeCompare(b.name);

/** Sports A to Z, each with its competitions by region and its awards together at the end. */
export function groupCompetitions(competitions: CompetitionSummary[]): CompetitionSport[] {
  const sports = [...new Map(competitions.map((c) => [c.sportId, c.sportName]))].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );
  return sports.map(([sportId, sportName]) => {
    const inSport = competitions.filter((c) => c.sportId === sportId).sort(byTierThenName);
    const events = inSport.filter((c) => c.kind === "competition");
    return {
      sportId,
      sportName,
      regions: REGION_ORDER.map((region) => ({
        region,
        name: REGION_NAMES[region],
        competitions: events.filter((c) => c.region === region),
      })).filter((group) => group.competitions.length > 0),
      awards: inSport.filter((c) => c.kind === "award"),
    };
  });
}

export type CompetitionFilter = { sportId?: string; region?: Region };

/** Reads the filter from the page's address, ignoring values that don't exist. */
export function parseCompetitionFilter(
  sports: CompetitionSport[],
  query: { sport?: string; region?: string },
): CompetitionFilter {
  return {
    sportId: sports.find((s) => s.sportId === query.sport)?.sportId,
    region: REGIONS.find((region) => region === query.region),
  };
}

/** What has been picked, in words. */
export function competitionFilterNames(sports: CompetitionSport[], { sportId, region }: CompetitionFilter) {
  const sportName = sports.find((s) => s.sportId === sportId)?.sportName;
  return [sportName, region && REGION_NAMES[region]].filter((name) => name !== undefined);
}

/** A region takes in its countries, so Europe includes England. */
const isWithin = (region: Region, wanted: Region | undefined) =>
  !wanted || region === wanted || regionParent(region) === wanted;

export function filterCompetitions(sports: CompetitionSport[], { sportId, region }: CompetitionFilter) {
  return sports
    .filter((sport) => !sportId || sport.sportId === sportId)
    .map((sport) => ({
      ...sport,
      regions: sport.regions.filter((group) => isWithin(group.region, region)),
      awards: sport.awards.filter((award) => isWithin(award.region, region)),
    }))
    .filter((sport) => sport.regions.length > 0 || sport.awards.length > 0);
}

function countMatching(sports: CompetitionSport[], filter: CompetitionFilter) {
  return filterCompetitions(sports, filter).flatMap((sport) => [
    ...sport.regions.flatMap((group) => group.competitions),
    ...sport.awards,
  ]).length;
}

/**
 * The choices for both filters. Each count assumes the other filter stays as it is, and choices
 * that would leave the page empty are left out unless already picked.
 */
export function competitionFilterOptions(sports: CompetitionSport[], filter: CompetitionFilter) {
  const sportOptions = sports
    .map(({ sportId, sportName }) => ({
      sportId,
      name: sportName,
      count: countMatching(sports, { ...filter, sportId }),
    }))
    .filter((option) => option.count > 0 || option.sportId === filter.sportId);

  const regionOption = (region: Region) => ({
    region,
    name: REGION_NAMES[region],
    count: countMatching(sports, { ...filter, region }),
  });
  const isListed = (option: { region: Region; count: number }) => option.count > 0 || option.region === filter.region;
  const regionOptions = REGION_ORDER.filter((region) => !regionParent(region))
    .map((parent) => ({
      ...regionOption(parent),
      countries: REGION_ORDER.filter((region) => regionParent(region) === parent)
        .map(regionOption)
        .filter(isListed),
    }))
    .filter((option) => isListed(option) || option.countries.length > 0);

  return {
    sports: sportOptions,
    regions: regionOptions,
    allSports: countMatching(sports, { region: filter.region }),
    allRegions: countMatching(sports, { sportId: filter.sportId }),
  };
}

export type CompetitionFilterOptions = ReturnType<typeof competitionFilterOptions>;

/** Honours still in the content, each with the honour its wins count toward. */
export async function loadHonours(db: Db) {
  const [honours, meta] = await Promise.all([
    db
      .select({
        id: t.honour.id,
        sportId: t.sport.id,
        sportName: t.sport.name,
        category: t.honour.category,
        kind: t.honour.kind,
        region: t.honour.region,
        tier: t.honour.tier,
      })
      .from(t.honour)
      .innerJoin(t.sport, eq(t.sport.id, t.honour.sportId))
      .where(isNull(t.honour.removedAt)),
    loadHonourMeta(db),
  ]);
  return {
    meta,
    honours: honours.map((h) => ({
      ...h,
      region: h.region as Region,
      family: resolveHonourFamily(h.id, meta.lineage),
    })),
  };
}

type Honour = Awaited<ReturnType<typeof loadHonours>>["honours"][number];

/** The pictures of the trophies presented today, keyed by honour. */
async function loadImages(db: Db, honours: Honour[]) {
  const [designs, models] = await Promise.all([
    db.select().from(t.trophyDesign).where(isNull(t.trophyDesign.removedAt)),
    loadModels(db),
  ]);
  const year = new Date().getFullYear();
  const images = new Map<string, string>();
  for (const honour of honours) {
    const design = chooseDesign(
      designs.filter((d) => d.honourId === honour.id),
      honour.category === "team" ? "team" : "person",
      year,
    );
    const model = models.find((m) => m.designId === design?.id);
    if (model) images.set(honour.id, `/${trophyStillKey(model.lod0)}`);
  }
  return images;
}

/** Only featured champions that haven't been removed have a profile to link to. */
const isLinkable = (entity: { isFeatured: boolean; removedAt: Date | null }) =>
  entity.isFeatured && entity.removedAt === null;

/** Every recorded win of these honours, with the players who were part of it. */
async function loadWins(db: Db, honourIds: string[]) {
  const wins = await db
    .select({
      winId: t.win.id,
      editionId: t.edition.id,
      honourId: t.edition.honourId,
      label: t.edition.label,
      year: t.edition.year,
      status: t.win.status,
      result: t.win.result,
      note: t.win.note,
      supersededByWinId: t.win.supersededByWinId,
      id: t.entity.id,
      name: t.entity.displayName,
      kind: t.entity.kind,
      isFeatured: t.entity.isFeatured,
      removedAt: t.entity.removedAt,
    })
    .from(t.win)
    .innerJoin(t.edition, eq(t.edition.id, t.win.editionId))
    .innerJoin(t.entity, eq(t.entity.id, t.win.recipientEntityId))
    .where(and(inArray(t.edition.honourId, honourIds), isNull(t.win.removedAt)))
    .orderBy(asc(t.entity.displayName));
  if (wins.length === 0) return [];

  const participants = await db
    .select({
      winId: t.winParticipant.winId,
      id: t.entity.id,
      name: t.entity.displayName,
      kind: t.entity.kind,
      isFeatured: t.entity.isFeatured,
      removedAt: t.entity.removedAt,
    })
    .from(t.winParticipant)
    .innerJoin(t.entity, eq(t.entity.id, t.winParticipant.personId))
    .where(
      inArray(
        t.winParticipant.winId,
        wins.map((w) => w.winId),
      ),
    )
    .orderBy(asc(t.entity.displayName));

  return wins.map((win) => ({
    ...win,
    linkable: isLinkable(win),
    /** Only our own champions: the rest of a squad isn't recorded in full. */
    players: participants
      .filter((p) => p.winId === win.winId && isLinkable(p))
      .map(({ id, name, kind }) => ({ id, name, kind, linkable: true })),
  }));
}

type Win = Awaited<ReturnType<typeof loadWins>>[number];

/** The ids of our champions with at least one of these wins on their shelf. */
function championsIn(wins: Win[]) {
  const ids = new Set<string>();
  for (const win of wins) {
    if (!countsTowardTotal({ status: win.status, supersededBy: win.supersededByWinId ?? undefined })) continue;
    if (win.linkable) ids.add(win.id);
    for (const player of win.players) ids.add(player.id);
  }
  return ids;
}

/**
 * One entry per competition or award. An old name whose wins count toward a newer one, such as
 * the First Division, is part of the newer entry rather than one of its own.
 */
export async function getCompetitions(db: Db): Promise<CompetitionSport[]> {
  const { honours, meta } = await loadHonours(db);
  const current = honours.filter((h) => h.family === h.id);
  const [images, wins] = await Promise.all([
    loadImages(db, current),
    loadWins(
      db,
      honours.map((h) => h.id),
    ),
  ]);
  const familyOf = new Map(honours.map((h) => [h.id, h.family]));
  const year = new Date().getFullYear();

  return groupCompetitions(
    current.map((honour) => ({
      id: honour.id,
      name: honourNameAt(meta.names.get(honour.id) ?? [], year),
      sportId: honour.sportId,
      sportName: honour.sportName,
      region: honour.region,
      kind: honour.kind,
      tier: honour.tier,
      image: images.get(honour.id) ?? null,
      champions: championsIn(wins.filter((w) => familyOf.get(w.honourId) === honour.id)).size,
    })),
  );
}

export type FormerName = { name: string; fromYear: number | null; toYear: number | null };

/** Earlier names, oldest first, including those of the old competitions that count toward this one. */
function formerNames(currentName: string, memberIds: string[], names: Map<string, FormerName[]>) {
  return memberIds
    .flatMap((id) => names.get(id) ?? [])
    .filter((period) => period.name !== currentName)
    .map(({ name, fromYear, toYear }) => ({ name, fromYear, toYear }))
    .sort((a, b) => (a.fromYear ?? a.toYear ?? 0) - (b.fromYear ?? b.toYear ?? 0));
}

/** Winners of an edition come before anyone placed behind them. */
const winnersFirst = (a: Win, b: Win) => Number(b.result === "winner") - Number(a.result === "winner");

/**
 * One competition with every recorded edition, newest first. An id that is now part of a newer
 * competition answers with where to go instead.
 */
export async function getCompetition(db: Db, id: string) {
  const { honours, meta } = await loadHonours(db);
  const honour = honours.find((h) => h.id === id);
  if (!honour) return null;
  if (honour.family !== honour.id) return { redirectTo: honour.family };

  const memberIds = honours.filter((h) => h.family === id).map((h) => h.id);
  const [images, wins] = await Promise.all([loadImages(db, [honour]), loadWins(db, memberIds)]);
  const name = honourNameAt(meta.names.get(id) ?? [], new Date().getFullYear());

  const editions = [...new Set(wins.map((w) => w.editionId))]
    .map((editionId) => {
      const rows = wins.filter((w) => w.editionId === editionId).sort(winnersFirst);
      const { honourId, label, year } = rows[0]!;
      return {
        honourId,
        label,
        year,
        nameAtTime: honourNameAt(meta.names.get(honourId) ?? [], year),
        winners: rows.map(({ winId, id, name, kind, linkable, status, result, note, players }) => ({
          winId,
          id,
          name,
          kind,
          linkable,
          status,
          result,
          note,
          players,
        })),
      };
    })
    .sort((a, b) => b.year - a.year || b.label.localeCompare(a.label));

  return {
    id,
    name,
    sportId: honour.sportId,
    sportName: honour.sportName,
    region: honour.region,
    regionName: REGION_NAMES[honour.region],
    kind: honour.kind,
    image: images.get(id) ?? null,
    formerNames: formerNames(name, memberIds, meta.names),
    champions: championsIn(wins).size,
    editions,
  };
}
