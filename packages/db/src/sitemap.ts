import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "./client";
import { loadHonours } from "./competitions";
import { profilePath } from "./digestEmail";
import { getFeaturedEntities } from "./queries";
import * as t from "./schema";

/** Every address with its own content: profiles, competitions and editions that have a winner recorded. */
export async function getSitemapPaths(db: Db): Promise<string[]> {
  const [champions, { honours }, editions] = await Promise.all([
    getFeaturedEntities(db),
    loadHonours(db),
    db
      .selectDistinct({ honourId: t.edition.honourId, label: t.edition.label })
      .from(t.edition)
      .innerJoin(t.honour, eq(t.honour.id, t.edition.honourId))
      .innerJoin(t.win, eq(t.win.editionId, t.edition.id))
      .where(and(isNull(t.honour.removedAt), isNull(t.win.removedAt))),
  ]);

  return [
    ...champions.map(profilePath),
    // An old name redirects to the competition its wins count toward, so it isn't listed.
    ...honours.filter((h) => h.family === h.id).map((h) => `/competitions/${h.id}`),
    ...editions.map((e) => `/honours/${encodeURIComponent(e.honourId)}/${encodeURIComponent(e.label)}`),
  ];
}
