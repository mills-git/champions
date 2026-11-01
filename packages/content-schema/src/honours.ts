import type { Win } from "./load";

type NamePeriod = { name: string; fromYear?: number | null; toYear?: number | null };

/** The name an honour went by in a given year, so old wins keep their period name. */
export function honourNameAt(names: readonly NamePeriod[], year: number): string {
  const match = names.find(
    (n) => (n.fromYear == null || n.fromYear <= year) && (n.toYear == null || year <= n.toYear),
  );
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
