import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";
import type { z } from "zod";
import {
  assetsFileSchema,
  editionsFileSchema,
  highlightsFileSchema,
  honoursFileSchema,
  peopleFileSchema,
  portraitsFileSchema,
  sourcesFileSchema,
  sportsFileSchema,
  teamsFileSchema,
  winsFileSchema,
  type WIN_STATUSES,
  type FactSource,
  type Highlight,
  type Honour,
  type Person,
  type Portrait,
  type Source,
  type Sport,
  type Team,
  type Total,
  type TrophyAsset,
  type WinGroup,
} from "./schema";

export type WinStatus = (typeof WIN_STATUSES)[number];

export type Win = {
  id: string;
  editionId: string;
  honour: string;
  label: string;
  /** The calendar year an edition finished, used for ordering and name lookups. */
  year: number;
  startOn?: string;
  endOn?: string;
  recipient: string;
  representing?: string;
  result: string;
  status: WinStatus;
  supersededBy?: string;
  note?: string;
  participants: { person: string; role: string; medalStatus?: string }[];
  statusEvents: { status: WinStatus; on: string; reason: string }[];
  sources: FactSource[];
};

/** One dated edition, from the editions files. */
export type EditionDate = {
  editionId: string;
  honour: string;
  label: string;
  endOn: string;
  sources: FactSource[];
};

export type Content = {
  sports: Sport[];
  sources: Source[];
  honours: Honour[];
  people: Person[];
  teams: Team[];
  wins: Win[];
  totals: Total[];
  editionDates: EditionDate[];
  highlights: (Highlight & { editionId: string })[];
  assets: TrophyAsset[];
  portraits: Portrait[];
};

/** "2004-05" finished in 2005, "1999-00" in 2000, and "2009" in 2009. */
export function editionYear(label: string): number {
  const season = /^(\d{4})[-/](\d{2})$/.exec(label);
  if (season) {
    const start = Number(season[1]);
    const endTwoDigits = Number(season[2]);
    const century = Math.floor(start / 100) * 100;
    return endTwoDigits < start % 100 ? century + 100 + endTwoDigits : century + endTwoDigits;
  }
  const calendar = /^(\d{4})$/.exec(label);
  if (calendar) return Number(calendar[1]);
  throw new Error(`Can't read a year from edition label "${label}"`);
}

export function editionId(honour: string, label: string): string {
  return `${honour}:${label}`;
}

export function winId(recipient: string, honour: string, label: string): string {
  return `${recipient}:${honour}:${label}`;
}

function yamlFiles(path: string): string[] {
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => {
      const child = join(path, name);
      if (statSync(child).isDirectory()) return yamlFiles(child);
      return name.endsWith(".yaml") ? [child] : [];
    });
}

function readAll<S extends z.ZodType>(root: string, path: string, schema: S): z.output<S>[] {
  return yamlFiles(join(root, path)).map((file) => {
    const parsed = schema.safeParse(parse(readFileSync(file, "utf8")));
    if (parsed.success) return parsed.data;
    const details = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`${relative(root, file)} is invalid:\n${details}`);
  });
}

function mergeSources(into: FactSource[], from: FactSource[]) {
  for (const source of from) {
    const known = into.some((s) => s.source === source.source && s.role === source.role);
    if (!known) into.push(source);
  }
}

/** The same win can come from a club's file and a player's file, so rows with one ID are merged. */
export function expandWins(groups: WinGroup[]): Win[] {
  const wins = new Map<string, Win>();
  for (const group of groups) {
    for (const entry of group.editions) {
      const edition = typeof entry === "string" ? { label: entry } : entry;
      const id = winId(group.recipient, group.honour, edition.label);
      const existing = wins.get(id);
      if (existing) {
        for (const participant of group.participants) {
          if (!existing.participants.some((p) => p.person === participant.person)) {
            existing.participants.push(participant);
          }
        }
        mergeSources(existing.sources, group.sources);
        continue;
      }
      const detail = typeof entry === "string" ? undefined : entry;
      wins.set(id, {
        id,
        editionId: editionId(group.honour, edition.label),
        honour: group.honour,
        label: edition.label,
        year: editionYear(edition.label),
        startOn: detail?.startOn,
        endOn: detail?.endOn,
        recipient: group.recipient,
        representing: group.representing,
        result: detail?.result ?? "winner",
        status: detail?.status ?? "valid",
        supersededBy: detail?.supersededBy,
        note: detail?.note,
        participants: [...group.participants],
        statusEvents: detail?.statusEvents ?? [],
        sources: [...group.sources],
      });
    }
  }
  return [...wins.values()];
}

export function expandEditionDates(
  groups: { honour: string; dates: Record<string, string>; sources: FactSource[] }[],
): EditionDate[] {
  return groups.flatMap((group) =>
    Object.entries(group.dates).map(([label, endOn]) => ({
      editionId: editionId(group.honour, label),
      honour: group.honour,
      label,
      endOn,
      sources: group.sources,
    })),
  );
}

/** Gives every win of a dated edition its date. A date already on a win is kept; validation flags a clash. */
export function applyEditionDates(wins: Win[], dates: EditionDate[]): Win[] {
  const byEdition = new Map(dates.map((d) => [d.editionId, d.endOn]));
  return wins.map((win) =>
    win.endOn || !byEdition.has(win.editionId) ? win : { ...win, endOn: byEdition.get(win.editionId) },
  );
}

export function loadContent(root: string): Content {
  const editionDates = expandEditionDates(readAll(root, "editions", editionsFileSchema).flatMap((f) => f.editions));
  const winsFiles = readAll(root, "wins", winsFileSchema);
  return {
    sports: readAll(root, "sports.yaml", sportsFileSchema).flatMap((f) => f.sports),
    sources: readAll(root, "sources.yaml", sourcesFileSchema).flatMap((f) => f.sources),
    honours: readAll(root, "honours", honoursFileSchema).flatMap((f) => f.honours),
    people: readAll(root, "people", peopleFileSchema).flatMap((f) => f.people),
    teams: readAll(root, "teams", teamsFileSchema).flatMap((f) => f.teams),
    wins: applyEditionDates(expandWins(winsFiles.flatMap((f) => f.wins)), editionDates),
    totals: winsFiles.flatMap((f) => f.totals),
    editionDates,
    highlights: readAll(root, "highlights", highlightsFileSchema)
      .flatMap((f) => f.highlights)
      .map((h) => ({ ...h, editionId: editionId(h.honour, h.label) })),
    assets: readAll(root, "assets", assetsFileSchema).flatMap((f) => f.assets),
    portraits: readAll(root, "portraits.yaml", portraitsFileSchema).flatMap((f) => f.portraits),
  };
}
