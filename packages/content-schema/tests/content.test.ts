import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { countsTowardTotal, honourNameAt, resolveHonourFamily } from "../src/honours";
import { applyEditionDates, editionYear, expandEditionDates, expandWins, loadContent } from "../src/load";
import { highlightSchema, portraitSchema, type WinGroup } from "../src/schema";
import { designFor, validateContent } from "../src/validate";

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = loadContent(resolve(here, "../fixtures"));
const real = loadContent(resolve(here, "../../../content"));

const errors = (content: typeof fixtures) => validateContent(content).filter((issue) => issue.severity === "error");

describe("editionYear", () => {
  it.each([
    ["2004-05", 2005],
    ["1999-00", 2000],
    ["1905", 1905],
    ["2024", 2024],
  ])("reads %s as %i", (label, year) => {
    expect(editionYear(label)).toBe(year);
  });

  it("refuses a label it can't read", () => {
    expect(() => editionYear("Spring 2020")).toThrow();
  });
});

describe("expandWins", () => {
  const base: WinGroup = { honour: "cup", recipient: "club", participants: [], editions: ["2020"], sources: [] };
  const source = { source: "press", role: "independent" as const };

  it("merges a club's row and a player's row for the same win", () => {
    const wins = expandWins([
      { ...base, sources: [source] },
      { ...base, participants: [{ person: "ada", role: "player" }], sources: [source] },
      { ...base, participants: [{ person: "ben", role: "player" }] },
    ]);
    expect(wins).toHaveLength(1);
    expect(wins[0]?.participants.map((p) => p.person)).toEqual(["ada", "ben"]);
    expect(wins[0]?.sources).toHaveLength(1);
  });
});

describe("awkward fixtures", () => {
  const win = (id: string) => fixtures.wins.find((w) => w.id === id);
  const honour = (id: string) => fixtures.honours.find((h) => h.id === id)!;

  it("has no content errors or warnings", () => {
    expect(validateContent(fixtures)).toEqual([]);
  });

  it("gives a green jacket rather than a cup", () => {
    expect(designFor(honour("fixture-masters"), "person", 2019)?.objectKind).toBe("jacket");
  });

  it("gives the team a trophy and the player a ring from one win", () => {
    const bowl = honour("fixture-bowl");
    expect(designFor(bowl, "team", 2005)?.objectKind).toBe("figurative");
    expect(designFor(bowl, "person", 2005)?.objectKind).toBe("ring");
    expect(win("fixture-gridiron:fixture-bowl:2005")?.participants[0]?.person).toBe("fixture-quarterback");
  });

  it("uses the name and design from the year of the win", () => {
    const continental = honour("fixture-continental");
    expect(honourNameAt(continental.names, 1956)).toBe("Fixture European Cup");
    expect(honourNameAt(continental.names, 2024)).toBe("Fixture Champions League");
    expect(designFor(continental, "team", 1956)?.id).toBe("fixture-continental-old");
    expect(designFor(continental, "team", 2024)?.id).toBe("fixture-continental-new");
  });

  it("keeps 15 wins of one trophy as 15 rows", () => {
    const wins = fixtures.wins.filter((w) => w.honour === "fixture-continental");
    expect(wins).toHaveLength(15);
    expect(new Set(wins.map((w) => w.id)).size).toBe(15);
  });

  it("counts old league titles toward the league that replaced them", () => {
    const lineage = fixtures.honours.flatMap((h) =>
      h.lineage.map((l) => ({ from: h.id, to: l.to, countsToward: l.countsToward })),
    );
    expect(resolveHonourFamily("fixture-first-division", lineage)).toBe("fixture-premier-league");
    expect(resolveHonourFamily("fixture-award", lineage)).toBe("fixture-award");
  });

  it("removes vacated wins from totals but keeps them listed", () => {
    const vacated = win("fixture-transfer:fixture-award:2016");
    expect(vacated?.status).toBe("vacated");
    expect(vacated && countsTowardTotal(vacated)).toBe(false);
    expect(vacated?.statusEvents).toHaveLength(1);
  });

  it("gives a transferred player wins with both clubs", () => {
    const recipients = fixtures.wins
      .filter((w) => w.participants.some((p) => p.person === "fixture-transfer"))
      .map((w) => w.recipient);
    expect(new Set(recipients)).toEqual(new Set(["fixture-club", "fixture-rivals"]));
  });

  it("handles rugby, darts and disputed chess titles", () => {
    expect(win("fixture-nation:fixture-rugby-world-cup:2019")).toBeDefined();
    expect(win("fixture-darts:fixture-darts-world:2021")).toBeDefined();
    expect(win("fixture-chess:fixture-chess-world:2000")?.status).toBe("disputed");
    expect(win("fixture-chess-rival:fixture-chess-world:2000")?.status).toBe("disputed");
  });
});

describe("validateContent", () => {
  const withWin = (change: Partial<(typeof fixtures.wins)[number]>) => ({
    ...fixtures,
    wins: [{ ...fixtures.wins[0]!, ...change }],
  });

  it.each([
    ["an unknown honour", { honour: "nope" }, "unknown honour"],
    ["an unknown recipient", { recipient: "nope" }, "unknown recipient"],
    ["no sources", { sources: [] }, "has no source"],
    ["an unknown source", { sources: [{ source: "nope", role: "primary" as const }] }, "unknown source"],
    ["a vacated win with no explanation", { status: "vacated" as const, statusEvents: [] }, "status event"],
  ])("rejects %s", (_, change, message) => {
    expect(
      errors(withWin(change))
        .map((e) => e.message)
        .join(),
    ).toContain(message);
  });

  it("rejects a duplicate entity id", () => {
    const content = { ...fixtures, people: [...fixtures.people, fixtures.people[0]!] };
    expect(errors(content).some((e) => e.message.includes("duplicate"))).toBe(true);
  });

  it("needs a country with a flag for every featured champion", () => {
    const [first, ...rest] = fixtures.people;
    const withCountry = (represents?: string) => ({ ...fixtures, people: [{ ...first!, represents }, ...rest] });
    expect(errors(withCountry()).map((e) => e.message)).toEqual(['featured, so it needs "represents" for its flag']);
    expect(errors(withCountry("Narnia")).map((e) => e.message)).toEqual(['no flag for "Narnia"']);
  });

  describe("totals", () => {
    const win = (label: string, over: Partial<(typeof fixtures.wins)[number]> = {}) => ({
      ...fixtures.wins.find((w) => w.honour === "fixture-bowl")!,
      id: `fixture-gridiron:fixture-bowl:${label}`,
      editionId: `fixture-bowl:${label}`,
      label,
      ...over,
    });
    const source = fixtures.sources[0]!.id;
    const check = (total: Partial<(typeof fixtures.totals)[number]>, wins = fixtures.wins) =>
      errors({
        ...fixtures,
        wins,
        editionDates: [],
        highlights: [],
        totals: [{ who: "fixture-quarterback", counting: "all", count: 1, source, ...total }],
      }).map((e) => e.message);

    it("says what it expected and what it found", () => {
      expect(check({ count: 2 }, [win("2005")])).toEqual(["expected 2, found 1; update the total or check the win"]);
    });

    it("tells wins received apart from wins played in", () => {
      expect(check({ counting: "played-in" }, [win("2005")])).toEqual([]);
      expect(check({ counting: "direct", count: 0 }, [win("2005")])).toEqual([]);
      expect(check({ who: "fixture-gridiron", counting: "direct" }, [win("2005")])).toEqual([]);
    });

    it("leaves out vacated, superseded and medal placings, and keeps shared titles", () => {
      const wins = [
        win("2005", { status: "shared" }),
        win("2006", { status: "vacated", statusEvents: [{ status: "vacated", on: "2007-01-01", reason: "x" }] }),
        win("2007", { supersededBy: "fixture-gridiron:fixture-bowl:2005" }),
        win("2008", { result: "silver" }),
      ];
      expect(check({}, wins)).toEqual([]);
    });

    it("counts an older honour toward the one that replaced it", () => {
      const league = fixtures.wins.filter((w) =>
        ["fixture-first-division", "fixture-premier-league"].includes(w.honour),
      );
      const who = league[0]!.recipient;
      const own = league.filter((w) => w.recipient === who);
      expect(own.some((w) => w.honour === "fixture-first-division")).toBe(true);
      expect(check({ who, honour: "fixture-premier-league", count: own.length }, own)).toEqual([]);
    });

    it.each([
      [{ who: "nope" }, 'unknown person or team "nope"'],
      [{ honour: "nope" }, 'unknown honour "nope"'],
      [{ source: "nope" }, 'unknown source "nope"'],
    ])("rejects %o", (total, message) => {
      expect(check(total, [win("2005")])).toContain(message);
    });

    it("refuses the same total twice", () => {
      const total = { who: "fixture-gridiron", counting: "all" as const, count: 1, source };
      const content = { ...fixtures, totals: [total, total] };
      expect(errors(content).map((e) => e.message)).toContain("total stated twice");
    });
  });

  describe("sources", () => {
    type Sources = (typeof fixtures.wins)[number]["sources"];
    const person = fixtures.people.find((p) => p.featured)!;
    const team = fixtures.teams.find((t) => t.featured)!;
    const withPerson = (change: Partial<typeof person>) => ({
      ...fixtures,
      people: fixtures.people.map((p) => (p.id === person.id ? { ...p, ...change } : p)),
    });
    const withTeam = (change: Partial<typeof team>) => ({
      ...fixtures,
      teams: fixtures.teams.map((t) => (t.id === team.id ? { ...t, ...change } : t)),
    });

    it.each(["primary", "independent"] as const)("accepts a single %s source", (role) => {
      const sources: Sources = [{ source: fixtures.sources[0]!.id, role }];
      const [first, ...rest] = fixtures.wins;
      expect(validateContent({ ...fixtures, wins: [{ ...first!, sources }, ...rest] })).toEqual([]);
      expect(validateContent(withPerson({ sources }))).toEqual([]);
      expect(validateContent(withTeam({ sources }))).toEqual([]);
    });

    it("needs a source for every featured champion", () => {
      const message = "featured, so it needs a source";
      expect(validateContent(withPerson({ sources: [] }))).toEqual([{ severity: "error", where: person.id, message }]);
      expect(validateContent(withTeam({ sources: [] }))).toEqual([{ severity: "error", where: team.id, message }]);
    });

    it("lets a person who isn't featured go without a source", () => {
      expect(validateContent(withPerson({ featured: false, sources: [] }))).toEqual([]);
    });
  });
});

describe("real content", () => {
  it("has no content errors", () => {
    expect(errors(real)).toEqual([]);
  });

  it("gives every win a source", () => {
    expect(real.wins.filter((w) => w.sources.length === 0)).toEqual([]);
  });
});

describe("tennis content", () => {
  const titles = (person: string, honours: string[]) =>
    real.wins.filter((w) => w.recipient === person && honours.includes(w.honour)).length;
  const slams = ["australian-open", "french-open", "wimbledon", "us-open"];
  const masters = [
    "indian-wells",
    "miami-open",
    "monte-carlo-masters",
    "hamburg-masters",
    "madrid-open",
    "italian-open",
    "canadian-open",
    "cincinnati-open",
    "shanghai-masters",
    "paris-masters",
  ];

  it("matches the totals stated by the sources", () => {
    expect(titles("federer", slams)).toBe(20);
    expect(titles("federer", masters)).toBe(28);
    expect(titles("federer", ["atp-finals"])).toBe(6);
    expect(titles("djokovic", slams)).toBe(24);
    expect(titles("djokovic", masters)).toBe(40);
    expect(titles("djokovic", ["atp-finals"])).toBe(7);
    expect(titles("alcaraz", slams)).toBe(7);
    expect(titles("alcaraz", masters)).toBe(9);
    expect(titles("alcaraz", ["atp-finals"])).toBe(1);
    expect(titles("sinner", slams)).toBe(5);
    expect(titles("sinner", masters)).toBe(10);
    expect(titles("sinner", ["atp-finals"])).toBe(2);
  });

  it("records Olympic medals other than gold by their placing", () => {
    const olympics = real.wins.filter((w) => w.honour === "olympic-tennis-singles");
    expect(olympics.map((w) => `${w.recipient} ${w.label} ${w.result}`).sort()).toEqual([
      "alcaraz 2024 silver",
      "djokovic 2008 bronze",
      "djokovic 2024 winner",
      "federer 2012 silver",
    ]);
  });
});

describe("basketball content", () => {
  const count = (recipient: string, honour: string) =>
    real.wins.filter((w) => w.recipient === recipient && w.honour === honour).length;
  const win = (id: string) => real.wins.find((w) => w.id === id);
  const nba = real.honours.find((h) => h.id === "nba-championship")!;

  it("matches the totals stated by the sources", () => {
    expect(count("los-angeles-lakers", "nba-championship")).toBe(17);
    expect(count("chicago-bulls", "nba-championship")).toBe(6);
    expect(count("michael-jordan", "nba-finals-mvp")).toBe(6);
    expect(count("michael-jordan", "nba-mvp")).toBe(5);
    expect(count("lebron-james", "nba-finals-mvp")).toBe(4);
    expect(count("lebron-james", "nba-mvp")).toBe(4);
    const lebronTitles = real.wins.filter(
      (w) => w.honour === "nba-championship" && w.participants.some((p) => p.person === "lebron-james"),
    );
    expect(lebronTitles.map((w) => w.recipient)).toEqual([
      "miami-heat",
      "miami-heat",
      "cleveland-cavaliers",
      "los-angeles-lakers",
    ]);
  });

  it("merges a team's file and a player's file into one win with both sources", () => {
    const bulls = win("chicago-bulls:nba-championship:1991");
    expect(bulls?.participants.map((p) => p.person)).toEqual(["michael-jordan"]);
    expect(bulls?.sources.map((s) => s.source).sort()).toEqual(["wikipedia-bulls", "wikipedia-michael-jordan"]);
    expect(real.wins.filter((w) => w.id === "los-angeles-lakers:nba-championship:2020")).toHaveLength(1);
  });

  it("gives early titles the earlier trophy and players a ring", () => {
    expect(designFor(nba, "team", 1972)?.id).toBe("nba-championship-early");
    expect(designFor(nba, "team", 1980)?.id).toBe("nba-championship-team");
    expect(designFor(nba, "person", 1991)?.objectKind).toBe("ring");
    expect(honourNameAt(nba.names, 1949)).toBe("BAA championship");
    expect(honourNameAt(nba.names, 1950)).toBe("NBA championship");
  });
});

describe("American football content", () => {
  const count = (person: string, honour: string) =>
    real.wins.filter(
      (w) => w.honour === honour && (w.recipient === person || w.participants.some((p) => p.person === person)),
    ).length;

  it("matches the totals stated by the sources", () => {
    expect(count("tom-brady", "super-bowl")).toBe(7);
    expect(count("tom-brady", "super-bowl-mvp")).toBe(5);
    expect(count("tom-brady", "nfl-mvp")).toBe(3);
    expect(count("jerry-rice", "super-bowl")).toBe(3);
    expect(count("jerry-rice", "super-bowl-mvp")).toBe(1);
    expect(count("jerry-rice", "nfl-offensive-player")).toBe(2);
  });

  it("keeps Rice's writers' MVP apart from the AP award", () => {
    expect(count("jerry-rice", "nfl-mvp")).toBe(0);
    expect(count("jerry-rice", "pfwa-mvp")).toBe(1);
  });

  it("labels Super Bowls by season, naming the game", () => {
    const first = real.wins.find((w) => w.id === "new-england-patriots:super-bowl:2001");
    expect(first?.note).toBe("Super Bowl XXXVI");
    expect(first?.year).toBe(2001);
  });
});

describe("golf content", () => {
  const majors = ["masters", "pga-championship", "us-open-golf", "open-championship"];
  const count = (person: string, honours: string[]) =>
    real.wins.filter(
      (w) => honours.includes(w.honour) && (w.recipient === person || w.participants.some((p) => p.person === person)),
    ).length;

  it("matches the totals stated by the sources", () => {
    expect(count("tiger-woods", majors)).toBe(15);
    expect(count("tiger-woods", ["masters"])).toBe(5);
    expect(count("tiger-woods", ["pga-tour-player-of-the-year"])).toBe(11);
    expect(count("rory-mcilroy", majors)).toBe(6);
    expect(count("rory-mcilroy", ["ryder-cup"])).toBe(6);
    expect(count("rory-mcilroy", ["race-to-dubai"])).toBe(8);
  });

  it("gives Masters champions a jacket", () => {
    const masters = real.honours.find((h) => h.id === "masters")!;
    expect(designFor(masters, "person", 2019)?.objectKind).toBe("jacket");
  });
});

describe("chess content", () => {
  const count = (person: string, honour: string) =>
    real.wins.filter(
      (w) => w.honour === honour && (w.recipient === person || w.participants.some((p) => p.person === person)),
    ).length;

  it("matches the totals stated by the sources", () => {
    expect(count("magnus-carlsen", "world-chess-championship")).toBe(5);
    expect(count("magnus-carlsen", "world-rapid-chess-championship")).toBe(6);
    expect(count("magnus-carlsen", "world-blitz-chess-championship")).toBe(9);
    expect(count("magnus-carlsen", "tata-steel-chess")).toBe(8);
    expect(count("magnus-carlsen", "norway-chess")).toBe(7);
    expect(count("magnus-carlsen", "chess-oscar")).toBe(5);
    expect(count("garry-kasparov", "world-chess-championship")).toBe(6);
    expect(count("garry-kasparov", "chess-olympiad")).toBe(8);
    expect(count("garry-kasparov", "chess-oscar")).toBe(11);
    expect(count("garry-kasparov", "linares-chess")).toBe(9);
    expect(count("garry-kasparov", "tata-steel-chess")).toBe(3);
  });

  it("names Kasparov's split-era titles as the classical championship", () => {
    const championship = real.honours.find((h) => h.id === "world-chess-championship")!;
    expect(honourNameAt(championship.names, 1990)).toBe("World Chess Championship");
    expect(honourNameAt(championship.names, 1995)).toBe("Classical World Chess Championship");
    expect(honourNameAt(championship.names, 2013)).toBe("World Chess Championship");
  });

  it("keeps shared titles counted but marked", () => {
    expect(real.wins.find((w) => w.id === "magnus-carlsen:world-blitz-chess-championship:2024")?.status).toBe("shared");
    expect(real.wins.find((w) => w.id === "garry-kasparov:linares-chess:2000")?.status).toBe("shared");
  });
});

describe("more football content", () => {
  const byRecipient = (recipient: string) => real.wins.filter((w) => w.recipient === recipient);
  it("merges players' club titles without duplicating them", () => {
    const ucl2014 = real.wins.find((w) => w.id === "real-madrid:european-cup:2013-14");
    expect(ucl2014?.participants.map((p) => p.person)).toEqual(["cristiano-ronaldo"]);
  });

  it("adds Kane's and Messi's titles to the club's own rows", () => {
    const bundesliga = real.wins.find((w) => w.id === "bayern-munich:bundesliga:2025-26");
    expect(bundesliga?.participants.map((p) => p.person)).toEqual(["harry-kane"]);
    const ligue1 = real.wins.find((w) => w.id === "paris-saint-germain:ligue-1:2021-22");
    expect(ligue1?.participants.map((p) => p.person)).toEqual(["messi"]);
  });

  it("counts First Division titles toward the Premier League", () => {
    const lineage = real.honours.flatMap((h) =>
      h.lineage.map((l) => ({ from: h.id, to: l.to, countsToward: l.countsToward })),
    );
    expect(resolveHonourFamily("first-division", lineage)).toBe("premier-league");
  });

  it("counts the pre-Bundesliga German title toward the Bundesliga", () => {
    const lineage = real.honours.flatMap((h) =>
      h.lineage.map((l) => ({ from: h.id, to: l.to, countsToward: l.countsToward })),
    );
    expect(resolveHonourFamily("german-championship", lineage)).toBe("bundesliga");
  });

  it("keeps the second tier's First Division years apart from the league titles", () => {
    const secondTier = real.honours.find((h) => h.id === "second-division")!;
    expect(honourNameAt(secondTier.names, 2002)).toBe("First Division (second tier)");
    expect(honourNameAt(secondTier.names, 1989)).toBe("Second Division");
    expect(honourNameAt(secondTier.names, 2026)).toBe("Second Division");
    expect(real.wins.find((w) => w.id === "manchester-city:second-division:2001-02")).toBeDefined();
  });

  it("keeps shared Charity Shields counted and marked", () => {
    const shared = byRecipient("liverpool").filter((w) => w.honour === "community-shield" && w.status === "shared");
    expect(shared.map((w) => w.label)).toEqual(["1964", "1965", "1977", "1986", "1990"]);
    expect(shared.every((w) => countsTowardTotal(w))).toBe(true);
    expect(real.wins.find((w) => w.id === "arsenal:community-shield:1991")?.status).toBe("shared");
    expect(real.wins.find((w) => w.id === "tottenham-hotspur:community-shield:1991")?.status).toBe("shared");
  });
});

describe("edition dates", () => {
  const source = { source: fixtures.sources[0]!.id, role: "independent" as const };
  const bowl = fixtures.wins.find((w) => w.honour === "fixture-bowl" && w.label === "2005")!;
  const withDates = (dates: Record<string, string>, honour = "fixture-bowl") => {
    const editionDates = expandEditionDates([{ honour, dates, sources: [source] }]);
    return { ...fixtures, editionDates, wins: applyEditionDates(fixtures.wins, editionDates) };
  };

  it("gives every win in the edition its date", () => {
    const content = withDates({ "2005": "2006-02-05" });
    expect(content.wins.find((w) => w.id === bowl.id)?.endOn).toBe("2006-02-05");
    expect(errors(content)).toEqual([]);
  });

  it("refuses a label nobody won, a date in the wrong year and an unknown honour", () => {
    expect(errors(withDates({ "2006": "2007-02-04" })).map((i) => i.message)).toEqual([
      "dated, but no win is in this edition (check the label)",
    ]);
    expect(errors(withDates({ "2005": "2009-02-05" })).map((i) => i.message)).toEqual([
      "date 2009-02-05 is far from the edition's year 2005",
    ]);
    expect(errors(withDates({ "2005": "2006-02-05" }, "no-such-honour"))).toHaveLength(1);
  });

  it("refuses a date that disagrees with one written on the win", () => {
    const content = withDates({ "2005": "2006-02-05" });
    content.wins = content.wins.map((w) => (w.id === bowl.id ? { ...w, endOn: "2006-02-06" } : w));
    expect(errors(content).map((i) => i.where)).toEqual([bowl.id]);
  });

  it("dates the real headline honours, each with a source", () => {
    expect(real.editionDates.length).toBeGreaterThanOrEqual(180);
    expect(real.editionDates.every((d) => d.sources.length > 0)).toBe(true);
    expect(real.wins.find((w) => w.id === "barcelona:european-cup:2008-09")?.endOn).toBe("2009-05-27");
  });
});

describe("highlights", () => {
  const win = fixtures.wins[0]!;
  const video = { honour: win.honour, label: win.label, youtubeId: "abcdefghijk", title: "Final", channel: "Official" };
  const withVideos = (...videos: (typeof video)[]) => ({
    ...fixtures,
    highlights: videos.map((v) => ({ ...v, editionId: `${v.honour}:${v.label}` })),
  });

  it("accepts a video for an edition somebody won", () => {
    expect(validateContent(withVideos(video))).toEqual(validateContent(fixtures));
  });

  it("refuses a video for an edition nobody won", () => {
    expect(errors(withVideos({ ...video, label: "1066" })).map((i) => i.message)).toEqual([
      "highlights video abcdefghijk is for an edition no win is in (check the label)",
    ]);
  });

  it("warns about a video listed twice", () => {
    const warnings = validateContent(withVideos(video, video)).filter((i) => i.severity === "warning");
    expect(warnings.map((i) => i.message)).toContain("highlights video listed twice");
  });

  it("takes only a bare YouTube ID, never a URL", () => {
    expect(highlightSchema.safeParse(video).success).toBe(true);
    expect(highlightSchema.safeParse({ ...video, youtubeId: "https://youtu.be/abcdefghijk" }).success).toBe(false);
    expect(highlightSchema.safeParse({ ...video, youtubeId: "short" }).success).toBe(false);
  });

  it("has every real video on an edition someone won", () => {
    expect(real.highlights.length).toBeGreaterThan(0);
    expect(errors(real)).toEqual([]);
  });
});

/** A profile can only name the last thing someone won if every win in their latest year has its day. */
describe("latest wins", () => {
  const featured = [...real.people, ...real.teams].filter((entity) => entity.featured);

  it.each(featured.map((entity) => entity.id))("dates every win in the latest year of %s", (id) => {
    const won = real.wins.filter(
      (win) =>
        (win.recipient === id || win.participants.some((p) => p.person === id)) &&
        countsTowardTotal(win) &&
        win.result === "winner",
    );
    const latest = Math.max(...won.map((win) => win.year));
    expect(won.filter((win) => win.year === latest && !win.endOn).map((win) => win.editionId)).toEqual([]);
  });
});

describe("portraits", () => {
  const { portraits } = real;

  it("has the recorded image for every entry", () => {
    for (const portrait of portraits) {
      const image = readFileSync(resolve(here, "../../../apps/web/public", portrait.file));
      expect(createHash("sha256").update(image).digest("hex"), portrait.person).toBe(portrait.sha256);
    }
  });

  it("refuses a licence that limits reuse", () => {
    expect(portraitSchema.safeParse({ ...portraits[0], licence: "CC BY-NC 2.0" }).success).toBe(false);
  });
});

describe("honour region and kind", () => {
  const honour = (id: string) => real.honours.find((h) => h.id === id)!;

  it("tells an event a player wins apart from an award", () => {
    expect(honour("wimbledon").kind).toBe("competition");
    expect(honour("ballon-dor").kind).toBe("award");
  });

  it("places a competition by who can enter it, not where it is played", () => {
    expect(honour("fa-cup").region).toBe("england");
    expect(honour("wimbledon").region).toBe("world");
    expect(honour("european-cup").region).toBe("europe");
  });

  it("keeps an old competition in the same region as the one it became", () => {
    for (const from of real.honours) {
      for (const link of from.lineage.filter((l) => l.countsToward)) {
        expect(from.region, from.id).toBe(honour(link.to).region);
      }
    }
  });

  it("refuses a team award", () => {
    const broken = structuredClone(fixtures);
    broken.honours.find((h) => h.category === "team")!.kind = "award";
    expect(errors(broken).map((e) => e.message)).toContain("an award must be individual");
  });
});
