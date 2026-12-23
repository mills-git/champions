import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadContent } from "@champions/content-schema";
import { createDb, databaseUrl } from "../src/client";
import {
  competitionFilterNames,
  competitionFilterOptions,
  filterCompetitions,
  getCompetition,
  getCompetitions,
  groupCompetitions,
  parseCompetitionFilter,
  type CompetitionSummary,
} from "../src/competitions";
import { runMigrations } from "../src/migrate";
import { syncContent } from "../src/sync";

const TEST_DATABASE = "champions_competitions_test";
const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../../content-schema/fixtures"));

const adminUrl = databaseUrl();
let handle: ReturnType<typeof createDb>;

beforeAll(async () => {
  const admin = postgres(adminUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists ${TEST_DATABASE} with (force)`);
  await admin.unsafe(`create database ${TEST_DATABASE}`);
  await admin.end();

  handle = createDb(adminUrl.replace(/\/[^/]+$/, `/${TEST_DATABASE}`));
  await runMigrations(handle.db);
  await syncContent(handle.db, fixtures);
});

afterAll(async () => {
  await handle.sql.end();
});

async function competition(id: string) {
  const found = await getCompetition(handle.db, id);
  if (!found || "redirectTo" in found) throw new Error(`no competition ${id}`);
  return found;
}

const entry = (name: string, extra: Partial<CompetitionSummary>): CompetitionSummary => ({
  id: name,
  name,
  sportId: "football",
  sportName: "Football",
  region: "world",
  kind: "competition",
  tier: 1,
  image: null,
  champions: 1,
  ...extra,
});

describe("groupCompetitions", () => {
  it("orders international regions before countries, then by tier and name", () => {
    const [football] = groupCompetitions([
      entry("Coupe", { region: "france", tier: 2 }),
      entry("Ligue", { region: "france" }),
      entry("Cup", { region: "england" }),
      entry("Euro", { region: "europe" }),
      entry("Globe", {}),
      entry("Golden Ball", { kind: "award" }),
    ]);
    expect(football!.regions.map((r) => r.name)).toEqual(["World", "Europe", "England", "France"]);
    expect(football!.regions.at(-1)!.competitions.map((c) => c.name)).toEqual(["Ligue", "Coupe"]);
    expect(football!.awards.map((c) => c.name)).toEqual(["Golden Ball"]);
  });
});

describe("competition filters", () => {
  const sports = groupCompetitions([
    entry("Cup", { region: "england" }),
    entry("Euro", { region: "europe" }),
    entry("Globe", {}),
    entry("Player of the Year", { region: "england", kind: "award" }),
    entry("Masters", { sportId: "golf", sportName: "Golf" }),
  ]);
  const names = (filtered: typeof sports) =>
    filtered.flatMap((s) => [...s.regions.flatMap((r) => r.competitions), ...s.awards]).map((c) => c.name);

  it("includes a region's countries, awards too", () => {
    expect(names(filterCompetitions(sports, { region: "europe" }))).toEqual(["Euro", "Cup", "Player of the Year"]);
    expect(names(filterCompetitions(sports, { region: "england" }))).toEqual(["Cup", "Player of the Year"]);
  });

  it("applies sport and region together, dropping sports left empty", () => {
    expect(names(filterCompetitions(sports, { region: "world" }))).toEqual(["Globe", "Masters"]);
    expect(names(filterCompetitions(sports, { sportId: "golf", region: "world" }))).toEqual(["Masters"]);
    expect(filterCompetitions(sports, { sportId: "golf", region: "europe" })).toEqual([]);
  });

  it("counts each choice against the other filter and leaves out empty ones", () => {
    const options = competitionFilterOptions(sports, { sportId: "football" });
    expect(options.sports.map((s) => [s.name, s.count])).toEqual([
      ["Football", 4],
      ["Golf", 1],
    ]);
    expect(options.regions.map((r) => [r.name, r.count, r.countries.map((c) => [c.name, c.count])])).toEqual([
      ["World", 1, []],
      ["Europe", 3, [["England", 2]]],
    ]);
    expect(options.allRegions).toBe(4);
    expect(competitionFilterOptions(sports, { region: "europe" }).sports.map((s) => s.name)).toEqual(["Football"]);
  });

  it("keeps the picked choices listed when nothing matches them", () => {
    const options = competitionFilterOptions(sports, { sportId: "golf", region: "england" });
    expect(options.sports.map((s) => s.name)).toContain("Golf");
    expect(options.regions.find((r) => r.name === "Europe")!.countries.map((c) => c.name)).toEqual(["England"]);
  });

  it("puts the picked choices into words", () => {
    expect(competitionFilterNames(sports, { sportId: "golf", region: "europe" })).toEqual(["Golf", "Europe"]);
    expect(competitionFilterNames(sports, {})).toEqual([]);
  });

  it("ignores values that don't exist", () => {
    expect(parseCompetitionFilter(sports, { sport: "curling", region: "mars" })).toEqual({});
    expect(parseCompetitionFilter(sports, { sport: "golf", region: "europe" })).toEqual({
      sportId: "golf",
      region: "europe",
    });
  });
});

describe("getCompetitions", () => {
  it("lists an old competition only as part of the one it became", async () => {
    const football = (await getCompetitions(handle.db)).find((s) => s.sportId === "football")!;
    const ids = football.regions.flatMap((r) => r.competitions.map((c) => c.id));
    expect(ids).toContain("fixture-premier-league");
    expect(ids).not.toContain("fixture-first-division");
  });
});

describe("getCompetition", () => {
  it("merges the old competition's years, keeping the name at the time", async () => {
    const league = await competition("fixture-premier-league");
    expect(league.editions.map((e) => e.label)).toEqual(["2017-18", "2012-13", "1991-92", "1989-90"]);
    expect(league.editions.at(-1)).toMatchObject({
      honourId: "fixture-first-division",
      nameAtTime: "Fixture First Division",
    });
    expect(league.formerNames.map((n) => n.name)).toEqual(["Fixture First Division"]);
  });

  it("redirects the old competition to the new one", async () => {
    expect(await getCompetition(handle.db, "fixture-first-division")).toEqual({
      redirectTo: "fixture-premier-league",
    });
  });

  it("names the champions in a side, and links only champions with a profile", async () => {
    const league = await competition("fixture-premier-league");
    const [rivals] = league.editions[0]!.winners;
    expect(rivals).toMatchObject({ id: "fixture-rivals", linkable: false });
    expect(rivals!.players.map((p) => p.id)).toEqual(["fixture-transfer"]);
  });

  it("keeps a vacated win listed and both claimants to a disputed year", async () => {
    const award = await competition("fixture-award");
    expect(award.editions.map((e) => [e.label, e.winners[0]!.status])).toEqual([
      ["2016", "vacated"],
      ["2014", "valid"],
    ]);
    const chess = await competition("fixture-chess-world");
    expect(chess.editions[0]!.winners.map((w) => w.status)).toEqual(["disputed", "disputed"]);
  });

  it("knows nothing about an id that isn't there", async () => {
    expect(await getCompetition(handle.db, "no-such-thing")).toBeNull();
  });
});
