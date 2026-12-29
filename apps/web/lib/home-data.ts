import { unstable_cache } from "next/cache";
import { HERO_LINEUP } from "@champions/cabinet-layout";
import { getAnniversaries, getChampionSummaries, getModelKeys, type CalendarDay } from "@champions/db";
import { getDb } from "./db";

/** The same hour as the profile pages, so the free database plan isn't queried on every visit. */
const options = { revalidate: 3600 };

export const cachedChampionSummaries = unstable_cache(() => getChampionSummaries(getDb()), ["home-champions"], options);

/** The day is an argument so it forms part of the cache key, and a new day is never served an old list. */
export const cachedAnniversaries = unstable_cache(
  (today: CalendarDay) => getAnniversaries(getDb(), today, { days: 7, limit: 6 }),
  ["home-anniversaries"],
  options,
);

/** The hero's models come from the database, so a model that has been taken down isn't shown. */
export const cachedHeroModels = unstable_cache(
  () =>
    getModelKeys(
      getDb(),
      HERO_LINEUP.map(({ design }) => design),
    ),
  ["home-hero-models"],
  options,
);
