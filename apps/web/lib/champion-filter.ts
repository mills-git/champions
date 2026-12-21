export type ChampionKindFilter = "player" | "team";

export interface ChampionFilter {
  q?: string;
  kind?: string;
  sport?: string;
}

interface Filterable {
  kind: "person" | "team";
  displayName: string;
  sportId: string;
  sportName: string;
}

/** Lower-cases and strips accents, so "beyonce" finds "Beyoncé". */
function normalise(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Anything other than "player" or "team" means no type filter. */
export function parseKind(kind: string | undefined): ChampionKindFilter | undefined {
  return kind === "player" || kind === "team" ? kind : undefined;
}

/**
 * Narrows champions by type, sport and a search over name and sport. Every word of the search must
 * match, in any order. Keeps the input order, so ranking stays with the caller.
 */
export function filterChampions<T extends Filterable>(champions: T[], filter: ChampionFilter): T[] {
  const kind = parseKind(filter.kind);
  const words = normalise(filter.q ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return champions.filter((champion) => {
    if (kind && champion.kind !== (kind === "player" ? "person" : "team")) return false;
    if (filter.sport && champion.sportId !== filter.sport) return false;
    const haystack = normalise(`${champion.displayName} ${champion.sportName}`);
    return words.every((word) => haystack.includes(word));
  });
}
