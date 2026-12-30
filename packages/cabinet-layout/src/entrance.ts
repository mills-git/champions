import type { Layout, Waypoint } from "./layout";

export type CabinetSummary = {
  titles: number;
  /** Different honours won at least once. */
  honours: number;
  medals: number;
  /** Edition labels of the earliest and latest titles. */
  first?: string;
  last?: string;
};

/** Only wins count as titles, so silver and bronze medals are tallied apart. */
export function cabinetSummary(layout: Layout): CabinetSummary {
  const won = layout.exhibits.filter((e) => (e.placement ?? "winner") === "winner");
  const labels = won.flatMap((e) => e.labels).sort();
  const all = layout.exhibits.reduce((sum, e) => sum + e.count, 0);
  return {
    titles: labels.length,
    honours: new Set(won.map((e) => e.honourName)).size,
    medals: all - labels.length,
    first: labels[0],
    last: labels[labels.length - 1],
  };
}

const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** The line under the name at the entrance, such as "24 titles · 8 honours · 2004 to 2024". */
export function describeSummary({ titles, honours, medals, first, last }: CabinetSummary): string {
  if (!first || !last) return medals > 0 ? plural(medals, "medal") : "No honours on record yet";
  const years = first === last ? first : `${first} to ${last}`;
  return [plural(titles, "title"), plural(honours, "honour"), years.replaceAll("-", "–")].join(" · ");
}

/** The line at the head of the trophy list, such as "9 trophies · 24 titles". */
export function describeTotals(layout: Layout): string {
  const { titles, medals } = cabinetSummary(layout);
  const parts = [plural(layout.exhibits.length, "trophy", "trophies")];
  if (titles > 0) parts.push(plural(titles, "title"));
  if (medals > 0) parts.push(plural(medals, "medal"));
  return parts.join(" · ");
}

/** Seconds spent looking at the name, then walking in. */
export const GLIDE_HOLD = 1.2;
export const GLIDE_WALK = 2.3;
export const GLIDE_SECONDS = GLIDE_HOLD + GLIDE_WALK;

/** Where the opening camera is after `elapsed` seconds: still at first, then easing from one spot to the other. */
export function glidePose(from: Waypoint, to: Waypoint, elapsed: number): { waypoint: Waypoint; done: boolean } {
  const t = Math.max(0, Math.min(1, (elapsed - GLIDE_HOLD) / GLIDE_WALK));
  if (t === 1) return { waypoint: to, done: true };
  const eased = t * t * (3 - 2 * t);
  const between = (a: number, b: number) => a + (b - a) * eased;
  return {
    waypoint: { x: between(from.x, to.x), z: between(from.z, to.z), yaw: between(from.yaw, to.yaw) },
    done: false,
  };
}
