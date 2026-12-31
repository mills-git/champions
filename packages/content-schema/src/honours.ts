import type { Win } from "./load";
import { REGIONS } from "./schema";

export type Region = (typeof REGIONS)[number];

export const REGION_NAMES: Record<Region, string> = {
  world: "World",
  europe: "Europe",
  "south-america": "South America",
  "north-america": "North America",
  "arab-world": "Arab world",
  "southern-hemisphere": "Southern hemisphere",
  england: "England",
  spain: "Spain",
  germany: "Germany",
  france: "France",
  italy: "Italy",
  portugal: "Portugal",
  "saudi-arabia": "Saudi Arabia",
  "united-states": "United States",
  "new-zealand": "New Zealand",
  japan: "Japan",
};

const INTERNATIONAL: Region[] = [
  "world",
  "europe",
  "south-america",
  "north-america",
  "arab-world",
  "southern-hemisphere",
];

/** International regions first, then countries by name. */
export const REGION_ORDER: readonly Region[] = [
  ...INTERNATIONAL,
  ...REGIONS.filter((region) => !INTERNATIONAL.includes(region)).sort((a, b) =>
    REGION_NAMES[a].localeCompare(REGION_NAMES[b]),
  ),
];

/** The wider region each country sits under. */
const REGION_PARENTS: Partial<Record<Region, Region>> = {
  england: "europe",
  spain: "europe",
  germany: "europe",
  france: "europe",
  italy: "europe",
  portugal: "europe",
  "saudi-arabia": "arab-world",
  "united-states": "north-america",
  "new-zealand": "southern-hemisphere",
};

export const regionParent = (region: Region): Region | undefined => REGION_PARENTS[region];

type NamePeriod = { name: string; fromYear?: number | null; toYear?: number | null };

/** The name an honour went by in a given year, so old wins keep their period name. */
export function honourNameAt(names: readonly NamePeriod[], year: number): string {
  const match = names.find((n) => (n.fromYear == null || n.fromYear <= year) && (n.toYear == null || year <= n.toYear));
  const fallback = names[names.length - 1];
  if (!match && !fallback) throw new Error("An honour needs at least one name");
  return (match ?? fallback)!.name;
}

/** Vacated wins stay listed but leave the shelf and the totals. */
export function countsTowardTotal(win: Pick<Win, "status" | "supersededBy">): boolean {
  return win.status !== "vacated" && !win.supersededBy;
}

/** Follows `countsToward` links, so First Division titles count with the Premier League. */
export function resolveHonourFamily(
  honourId: string,
  lineage: readonly { from: string; to: string; countsToward: boolean }[],
): string {
  let current = honourId;
  const visited = new Set([current]);
  for (;;) {
    const next = lineage.find((link) => link.from === current && link.countsToward)?.to;
    if (!next || visited.has(next)) return current;
    visited.add(next);
    current = next;
  }
}
