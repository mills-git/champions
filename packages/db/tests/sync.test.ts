import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { count, eq, isNotNull } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadContent, type Content, type TrophyAsset } from "@champions/content-schema";
import { createDb, databaseUrl } from "../src/client";
import { runMigrations } from "../src/migrate";
import { chooseDesign, getCabinet, getCabinetWins } from "../src/cabinet";
import {
  getChampionSummaries,
  getEditionPage,
  getEntityProfile,
  getFeaturedEntities,
  getPortraitCredits,
} from "../src/queries";
import { getModelKeys } from "../src/cabinet";
import * as t from "../src/schema";
import { syncContent } from "../src/sync";

const TEST_DATABASE = "champions_test";
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../../content-schema/fixtures"));

const adminUrl = databaseUrl();
const testUrl = adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`);

let handle: ReturnType<typeof createDb>;

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(testUrl);
  await runMigrations(handle.db);
  await syncContent(handle.db, fixtures);
});

afterAll(async () => {
  await handle.sql.end();
});

async function rowCount(table: PgTable) {
  const [row] = await handle.db.select({ value: count() }).from(table);
  return row!.value;
}

describe("syncContent", () => {
  it("writes every win", async () => {
    expect(await rowCount(t.win)).toBe(fixtures.wins.length);
  });

  it("writes each honour's region and kind, and updates them", async () => {
    const [first, ...rest] = fixtures.honours;
    const moved = { ...first!, region: "europe" as const };
    await syncContent(handle.db, { ...fixtures, honours: [moved, ...rest] });
    const [row] = await handle.db.select().from(t.honour).where(eq(t.honour.id, moved.id));
    expect(row).toMatchObject({ region: "europe", kind: moved.kind });
    await syncContent(handle.db, fixtures);
  });

  it("changes nothing when run twice", async () => {
    const before = {
      wins: await rowCount(t.win),
      memberships: await rowCount(t.membership),
      facts: await rowCount(t.factSource),
      events: await rowCount(t.winStatusEvent),
    };
    await syncContent(handle.db, fixtures);
    expect({
      wins: await rowCount(t.win),
      memberships: await rowCount(t.membership),
      facts: await rowCount(t.factSource),
      events: await rowCount(t.winStatusEvent),
    }).toEqual(before);
  });

  it("tombstones removed content, then revives it when it returns", async () => {
    const removedWin = "fixture-darts:fixture-darts-world:2021";
    const smaller: Content = { ...fixtures, wins: fixtures.wins.filter((w) => w.id !== removedWin) };

    await syncContent(handle.db, smaller);
    const removed = await handle.db.select().from(t.win).where(isNotNull(t.win.removedAt));
    expect(removed.map((w) => w.id)).toEqual([removedWin]);

    await syncContent(handle.db, fixtures);
    const [restored] = await handle.db.select().from(t.win).where(eq(t.win.id, removedWin));
    expect(restored?.removedAt).toBeNull();
  });

  it("keeps the status history when a status event leaves the files", async () => {
    const withoutEvents: Content = {
      ...fixtures,
      wins: fixtures.wins.map((w) => ({ ...w, statusEvents: [] })),
    };
    await syncContent(handle.db, withoutEvents);
    expect(await rowCount(t.winStatusEvent)).toBe(1);
    await syncContent(handle.db, fixtures);
  });

  it("records asset rights, and keeps a replaced model on record as retired", async () => {
    const asset = (id: string, sha: string): TrophyAsset => ({
      id,
      design: "fixture-masters-jacket",
      sha256: sha.repeat(64),
      status: "draft",
      lod0: { key: `trophies/${id}.lod0.glb`, triangles: 100, bytes: 1000 },
      lod1: { key: `trophies/${id}.lod1.glb`, triangles: 50, bytes: 500 },
      rights: { origin: "procedural", tool: "Fixture", licence: "Original work", commercialOk: true },
    });

    await syncContent(handle.db, { ...fixtures, assets: [asset("first", "a")] });
    await syncContent(handle.db, { ...fixtures, assets: [asset("second", "b")] });

    const assets = await handle.db.select().from(t.asset).orderBy(t.asset.id);
    expect(assets.map((a) => [a.id, a.status])).toEqual([
      ["first", "retired"],
      ["second", "draft"],
    ]);
    expect(assets[1]?.lodStorageKey).toBe("trophies/second.lod1.glb");

    const links = await handle.db.select().from(t.designAsset);
    expect(links.map((l) => l.assetId)).toEqual(["second"]);
    expect(await rowCount(t.assetRights)).toBe(2);

    const designs = ["fixture-masters-jacket"];
    expect(await getModelKeys(handle.db, designs)).toEqual({ [designs[0]!]: "trophies/second.lod0.glb" });
    await syncContent(handle.db, { ...fixtures, assets: [{ ...asset("second", "b"), status: "takedown" }] });
    expect(await getModelKeys(handle.db, designs)).toEqual({});
    await syncContent(handle.db, { ...fixtures, assets: [asset("second", "b")] });
  });
});

describe("getEntityProfile", () => {
  it("returns only featured entities of the right kind", async () => {
    expect(await getEntityProfile(handle.db, "fixture-darts", "person")).toBeNull();
    expect(await getEntityProfile(handle.db, "fixture-club", "person")).toBeNull();
    expect(await getEntityProfile(handle.db, "does-not-exist", "team")).toBeNull();
  });

  it("flags the country on a profile", async () => {
    const player = await getEntityProfile(handle.db, "fixture-transfer", "person");
    const club = await getEntityProfile(handle.db, "fixture-club", "team");
    expect(player?.country).toEqual({ name: "England", code: "gb-eng" });
    expect(club?.country).toEqual({ name: "Italy", code: "it" });
  });

  it("merges a renamed league into one row and keeps period names", async () => {
    const club = await getEntityProfile(handle.db, "fixture-club", "team");
    const league = club?.honours.find((h) => h.honourId === "fixture-premier-league");
    expect(league?.count).toBe(3);
    expect(league?.name).toBe("Fixture Premier League");
    expect(league?.editions.map((e) => e.nameAtTime)).toEqual([
      "Fixture Premier League",
      "Fixture First Division",
      "Fixture First Division",
    ]);
  });

  it("shows 15 wins of a renamed trophy as one honour with period names", async () => {
    const club = await getEntityProfile(handle.db, "fixture-club", "team");
    const continental = club?.honours.find((h) => h.honourId === "fixture-continental");
    expect(continental?.count).toBe(15);
    expect(continental?.name).toBe("Fixture Champions League");
    expect(continental?.editions.at(-1)?.nameAtTime).toBe("Fixture European Cup");
    expect(club?.total).toBe(18);
  });

  it("credits a player with team wins at both clubs, naming the club", async () => {
    const player = await getEntityProfile(handle.db, "fixture-transfer", "person");
    const league = player?.honours.find((h) => h.honourId === "fixture-premier-league");
    expect(league?.editions.map((e) => e.through)).toEqual(["Fixture Rivals", "Fixture Club"]);
  });

  it("lists a vacated win but leaves it out of the totals", async () => {
    const player = await getEntityProfile(handle.db, "fixture-transfer", "person");
    const award = player?.honours.find((h) => h.honourId === "fixture-award");
    expect(award?.editions).toHaveLength(2);
    expect(award?.count).toBe(1);
    expect(award?.editions.find((e) => e.label === "2016")?.counted).toBe(false);
    expect(player?.total).toBe(3);
  });

  it("marks a membership team linkable only when its page exists", async () => {
    const player = await getEntityProfile(handle.db, "fixture-transfer", "person");
    const memberships = player?.kind === "person" ? player.memberships : [];
    expect(memberships.map((m) => [m.teamId, m.linkable])).toEqual([
      ["fixture-club", true],
      ["fixture-rivals", false],
    ]);
  });

  it("returns object kinds beyond cups", async () => {
    const golfer = await getEntityProfile(handle.db, "fixture-golfer", "person");
    expect(golfer?.honours[0]?.objectKinds).toEqual(["jacket"]);
  });

  it("returns the sources behind a profile", async () => {
    const golfer = await getEntityProfile(handle.db, "fixture-golfer", "person");
    expect(golfer?.sources.map((s) => s.publisher).sort()).toEqual(["Fixture Board", "Fixture Press"]);
  });

  it("lists featured entities with their sport", async () => {
    const featured = await getFeaturedEntities(handle.db);
    expect(featured.map((e) => e.id)).toContain("fixture-club");
    expect(featured.map((e) => e.id)).not.toContain("fixture-darts");
  });
});

describe("getCabinet", () => {
  it("gives a redesigned trophy one stand per design", async () => {
    const club = await getCabinet(handle.db, "fixture-club", "team");
    const continental = club?.exhibits.filter((e) => e.honourName === "Fixture Champions League");
    expect(continental?.map((e) => [e.designId, e.labels.length])).toEqual([
      ["fixture-continental-old", 6],
      ["fixture-continental-new", 9],
    ]);
  });

  it("lets a player share their team's trophy design, from both clubs", async () => {
    const player = await getCabinet(handle.db, "fixture-transfer", "person");
    const league = player?.exhibits.find((e) => e.designId === "fixture-premier-league-team");
    expect(league?.labels).toEqual(["2012-13", "2017-18"]);
  });

  it("keeps a vacated win off the shelf", async () => {
    const player = await getCabinet(handle.db, "fixture-transfer", "person");
    expect(player?.exhibits.find((e) => e.designId === "fixture-award-person")?.labels).toEqual(["2014"]);
  });

  it("uses the recorded model when a design has one", async () => {
    const golfer = await getCabinet(handle.db, "fixture-golfer", "person");
    expect(golfer?.exhibits[0]?.objectKind).toBe("jacket");
    expect(golfer?.exhibits[0]?.model?.lod1).toEqual({ url: "/trophies/second.lod1.glb", triangles: 50 });
  });

  it("only builds cabinets for featured entities", async () => {
    expect(await getCabinet(handle.db, "fixture-darts", "person")).toBeNull();
  });
});

describe("getCabinetWins", () => {
  it("lists each stand's wins in the order of its labels", async () => {
    const club = await getCabinet(handle.db, "fixture-club", "team");
    const wins = await getCabinetWins(handle.db, "fixture-club", "team");
    expect(Object.keys(wins).sort()).toEqual(club!.exhibits.map((e) => e.designId).sort());
    for (const exhibit of club!.exhibits) {
      expect(wins[exhibit.designId]?.map((w) => w.label)).toEqual(exhibit.labels);
    }
  });

  it("attaches videos and the team's players to their year", async () => {
    const wins = await getCabinetWins(handle.db, "fixture-club", "team");
    const [league] = Object.values(wins)
      .flat()
      .filter((w) => w.honourId === "fixture-premier-league");
    expect(league?.players).toHaveLength(1);
    expect(league?.highlights.map((h) => h.youtubeId)).toEqual(["fixture_001"]);
    expect(league?.through).toBeNull();
  });

  it("names a player's team and leaves out vacated wins", async () => {
    const wins = await getCabinetWins(handle.db, "fixture-transfer", "person");
    expect(wins["fixture-premier-league-team"]?.map((w) => w.through !== null)).toEqual([true, true]);
    expect(wins["fixture-award-person"]?.map((w) => w.label)).toEqual(["2014"]);
  });
});

describe("chooseDesign", () => {
  const design = (
    id: string,
    recipientKind: "person" | "team",
    validFrom: number | null = null,
    validTo: number | null = null,
  ) =>
    ({
      id,
      honourId: "h",
      name: id,
      recipientKind,
      objectKind: "cup",
      placement: "winner",
      validFrom,
      validTo,
      removedAt: null,
    }) as const;

  it("gives a player the ring and the team the trophy from the same win", () => {
    const designs = [design("trophy", "team"), design("ring", "person")];
    expect(chooseDesign([...designs], "person", 2005)?.id).toBe("ring");
    expect(chooseDesign([...designs], "team", 2005)?.id).toBe("trophy");
  });

  it("picks the design in use that year", () => {
    const designs = [design("old", "team", null, 1966), design("new", "team", 1967)];
    expect(chooseDesign([...designs], "team", 1956)?.id).toBe("old");
    expect(chooseDesign([...designs], "team", 2024)?.id).toBe("new");
  });
});

describe("chooseDesign placements", () => {
  const medal = (id: string, placement: string) =>
    ({
      id,
      honourId: "h",
      name: id,
      recipientKind: "person",
      objectKind: "medal",
      placement,
      validFrom: null,
      validTo: null,
      removedAt: null,
    }) as const;
  const medals = [medal("gold", "winner"), medal("silver", "silver"), medal("bronze", "bronze")];

  it("gives each placing its own medal", () => {
    expect(chooseDesign([...medals], "person", 2008, "bronze")?.id).toBe("bronze");
    expect(chooseDesign([...medals], "person", 2012, "silver")?.id).toBe("silver");
    expect(chooseDesign([...medals], "person", 2024)?.id).toBe("gold");
  });

  it("falls back to the winner's design for a placing without its own", () => {
    expect(chooseDesign([medal("trophy", "winner")], "person", 2010, "runner-up")?.id).toBe("trophy");
  });
});

describe("getChampionSummaries", () => {
  it("gives every featured champion the same total as their profile", async () => {
    const summaries = await getChampionSummaries(handle.db);
    for (const summary of summaries) {
      const profile = await getEntityProfile(handle.db, summary.id, summary.kind);
      expect(summary.total, summary.id).toBe(profile?.total);
    }
    expect(summaries.map((s) => s.id).sort()).toEqual((await getFeaturedEntities(handle.db)).map((e) => e.id).sort());
  });

  it("leads with a champion's biggest major honours", async () => {
    const club = (await getChampionSummaries(handle.db)).find((s) => s.id === "fixture-club");
    expect(club?.highlights[0]).toEqual({ name: "Fixture Champions League", count: 15 });
    expect(club?.highlights).toHaveLength(2);
  });

  it("flags the country a player represents, or a team is from", async () => {
    const summaries = await getChampionSummaries(handle.db);
    const flag = (id: string) => summaries.find((s) => s.id === id)?.country;
    expect(flag("fixture-transfer")).toEqual({ name: "England", code: "gb-eng" });
    expect(flag("fixture-club")).toEqual({ name: "Italy", code: "it" });
  });

  it("counts team wins for players who shared in them", async () => {
    const player = (await getChampionSummaries(handle.db)).find((s) => s.id === "fixture-transfer");
    expect(player?.total).toBe(3);
  });
});

describe("getEditionPage", () => {
  it("shows the winner, the players who share the win, and the curated video", async () => {
    const page = await getEditionPage(handle.db, "fixture-premier-league", "2012-13");
    expect(page?.winners.map((w) => w.id)).toEqual(["fixture-club"]);
    expect(page?.winners[0]?.participants.map((p) => p.id)).toEqual(["fixture-transfer"]);
    expect(page?.highlights).toEqual([
      { youtubeId: "fixture_001", title: "Fixture highlights", channel: "Fixture Channel" },
    ]);
    expect(page?.sources.length).toBeGreaterThan(0);
  });

  it("has no highlights section data for an edition without a video", async () => {
    const page = await getEditionPage(handle.db, "fixture-premier-league", "2017-18");
    expect(page?.highlights).toEqual([]);
  });

  it("keeps a vacated win on the page with its status", async () => {
    const page = await getEditionPage(handle.db, "fixture-award", "2016");
    expect(page?.winners.map((w) => w.status)).toEqual(["vacated"]);
  });

  it("uses the name the honour had at the time", async () => {
    const early = await getEditionPage(handle.db, "fixture-first-division", "1989-90");
    const later = await getEditionPage(handle.db, "fixture-premier-league", "2012-13");
    expect(early?.honourName).not.toBe(later?.honourName);
  });

  it("is missing for an unknown honour or label", async () => {
    expect(await getEditionPage(handle.db, "fixture-premier-league", "1066")).toBeNull();
    expect(await getEditionPage(handle.db, "no-such-honour", "2012-13")).toBeNull();
  });

  it("gives each honours-list edition the honour it belongs to, so the year can link to its page", async () => {
    const profile = await getEntityProfile(handle.db, "fixture-club", "team");
    const ids = profile?.honours.flatMap((g) => g.editions.map((e) => e.honourId));
    expect(ids).toContain("fixture-first-division");
    expect(ids).toContain("fixture-premier-league");
  });
});

describe("getEditionPage trophy", () => {
  const model = (design: string): TrophyAsset => ({
    id: design,
    design,
    sha256: "c".repeat(64),
    status: "draft",
    lod0: { key: `trophies/${design}.lod0.glb`, triangles: 100, bytes: 1000 },
    lod1: { key: `trophies/${design}.lod1.glb`, triangles: 50, bytes: 500 },
    rights: { origin: "procedural", tool: "Fixture", licence: "Original work", commercialOk: true },
  });
  const designsOf = (honourId: string) => fixtures.honours.find((h) => h.id === honourId)!.designs.map((d) => d.id);

  beforeAll(async () => {
    const designs = ["fixture-continental-new", ...designsOf("fixture-award")];
    await syncContent(handle.db, { ...fixtures, assets: designs.map(model) });
  });

  it("shows the design of that year, with a cabinet for the winner", async () => {
    const page = await getEditionPage(handle.db, "fixture-continental", "2023-24");
    expect(page?.trophy).toEqual({
      name: "New cup",
      objectKind: "cup",
      image: "/trophies/fixture-continental-new.webp",
      cabinets: [{ id: "fixture-club", name: page?.winners[0]?.name, kind: "team" }],
    });
  });

  it("shows nothing for a design with no model", async () => {
    const page = await getEditionPage(handle.db, "fixture-continental", "1955-56");
    expect(page?.trophy).toBeNull();
  });

  it("shows nothing when the only win was vacated", async () => {
    expect(designsOf("fixture-award").length).toBeGreaterThan(0);
    const page = await getEditionPage(handle.db, "fixture-award", "2016");
    expect(page?.trophy).toBeNull();
    expect((await getEditionPage(handle.db, "fixture-award", "2014"))?.trophy).not.toBeNull();
  });
});

/** Last, because syncing without the models used above retires them. */
describe("portraits", () => {
  it("shows a player's photo with its credit until it is taken down", async () => {
    const photo = {
      person: "fixture-transfer",
      file: "portraits/fixture.jpg",
      sha256: "d".repeat(64),
      status: "draft" as const,
      alt: "Fixture photo",
      author: "Fixture Author",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Fixture.jpg",
      focus: "50% 50%",
    };
    const portrait = async () => {
      const player = await getEntityProfile(handle.db, "fixture-transfer", "person");
      return player?.kind === "person" ? player.portrait : undefined;
    };

    await syncContent(handle.db, { ...fixtures, portraits: [photo] });
    expect(await getPortraitCredits(handle.db)).toEqual([
      expect.objectContaining({ personId: photo.person, author: photo.author, licence: photo.licence }),
    ]);
    expect(await portrait()).toMatchObject({ file: photo.file, author: photo.author, licence: photo.licence });
    await syncContent(handle.db, { ...fixtures, portraits: [{ ...photo, status: "takedown" }] });
    expect(await portrait()).toBeNull();
    expect(await getPortraitCredits(handle.db)).toEqual([]);
    await syncContent(handle.db, fixtures);
  });
});
