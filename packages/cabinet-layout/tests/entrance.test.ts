import { describe, expect, it } from "vitest";
import { resolveCircle } from "../src/collision";
import { cabinetSummary, describeSummary, describeTotals, GLIDE_HOLD, GLIDE_WALK, glidePose } from "../src/entrance";
import { buildLayout, type ExhibitInput } from "../src/layout";

function exhibit(honourName: string, labels: string[], placement = "winner"): ExhibitInput {
  const designId = `${honourName}-${placement}`;
  return { designId, honourName, designName: honourName, tier: 1, objectKind: "cup", placement, labels };
}

describe("cabinet summary", () => {
  it("counts wins as titles and leaves medals out", () => {
    const layout = buildLayout([
      exhibit("League", ["2004-05", "2008-09"]),
      exhibit("Cup", ["2012"]),
      exhibit("Games", ["2000"], "bronze"),
    ]);
    expect(cabinetSummary(layout)).toEqual({ titles: 3, honours: 2, medals: 1, first: "2004-05", last: "2012" });
    expect(describeSummary(cabinetSummary(layout))).toBe("3 titles · 2 honours · 2004–05 to 2012");
  });

  it("counts a redesigned trophy as one honour", () => {
    const redesigned = { ...exhibit("League", ["2020"]), designId: "newer" };
    const summary = cabinetSummary(buildLayout([exhibit("League", ["2001"]), redesigned]));
    expect(summary).toMatchObject({ titles: 2, honours: 1 });
  });

  it("says so for medals only, one title, and nothing at all", () => {
    const describeFor = (exhibits: ExhibitInput[]) => describeSummary(cabinetSummary(buildLayout(exhibits)));
    expect(describeFor([exhibit("Games", ["2008"], "bronze")])).toBe("1 medal");
    expect(describeFor([exhibit("Cup", ["2012"])])).toBe("1 title · 1 honour · 2012");
    expect(describeFor([])).toBe("No honours on record yet");
  });
});

describe("trophy list totals", () => {
  const totals = (exhibits: ExhibitInput[]) => describeTotals(buildLayout(exhibits));

  it("counts the trophies listed and the titles won", () => {
    expect(totals([exhibit("League", ["2004-05", "2008-09"]), exhibit("Cup", ["2012"])])).toBe("2 trophies · 3 titles");
  });

  it("counts medals apart from titles", () => {
    expect(totals([exhibit("League", ["2001"]), exhibit("Games", ["2000", "2004"], "bronze")])).toBe(
      "2 trophies · 1 title · 2 medals",
    );
    expect(totals([exhibit("Games", ["2008"], "bronze")])).toBe("1 trophy · 1 medal");
  });
});

describe("opening glide", () => {
  const layout = buildLayout([exhibit("League", ["2004"])]);
  const { start } = layout.foyer;
  const at = (elapsed: number) => glidePose(start, layout.spawn, elapsed);

  it("holds on the name, then ends exactly on the spawn point", () => {
    expect(at(0)).toEqual({ waypoint: start, done: false });
    expect(at(GLIDE_HOLD).waypoint).toEqual(start);
    expect(at(GLIDE_HOLD + GLIDE_WALK)).toEqual({ waypoint: layout.spawn, done: true });
    expect(at(Infinity)).toEqual({ waypoint: layout.spawn, done: true });
  });

  it("walks forward through the doorway without touching a wall", () => {
    let previous = start.z;
    for (let elapsed = 0; elapsed <= GLIDE_HOLD + GLIDE_WALK; elapsed += 0.05) {
      const { x, z } = at(elapsed).waypoint;
      expect(resolveCircle({ x, z }, 0.3, layout.segments)).toEqual({ x, z });
      expect(z).toBeLessThanOrEqual(previous);
      previous = z;
    }
  });
});
