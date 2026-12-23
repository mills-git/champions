import type { HonourEdition, HonourGroup } from "./queries";

export type LatestWin = {
  honour: HonourGroup;
  /** Always carries the day it was won. */
  edition: HonourEdition & { endOn: string };
  /** How many other honours were won on the same day. */
  sameDay: number;
};

const isDated = <T extends { edition: HonourEdition }>(win: T): win is T & { edition: LatestWin["edition"] } =>
  win.edition.endOn !== null;

/**
 * The last thing a player or team won. A placing such as silver isn't a win. If any win in the
 * newest year has no date, it could be the latest, so nothing is returned rather than a guess.
 */
export function latestWin(honours: HonourGroup[]): LatestWin | null {
  const won = honours.flatMap((honour) =>
    honour.editions
      .filter((edition) => edition.counted && edition.result === "winner")
      .map((edition) => ({ honour, edition })),
  );
  const newestYear = Math.max(...won.map((win) => win.edition.year));
  if (won.some((win) => win.edition.year === newestYear && win.edition.endOn === null)) return null;

  const [latest, ...rest] = won
    .filter(isDated)
    .sort(
      (a, b) =>
        b.edition.endOn.localeCompare(a.edition.endOn) ||
        a.honour.tier - b.honour.tier ||
        a.honour.name.localeCompare(b.honour.name),
    );
  if (!latest) return null;
  return { ...latest, sameDay: rest.filter((win) => win.edition.endOn === latest.edition.endOn).length };
}
