import { describe, expect, it } from "vitest";
import { latestWin } from "../src/latestWin";
import type { HonourEdition, HonourGroup } from "../src/queries";

function edition(year: number, endOn: string | null, extra: Partial<HonourEdition> = {}): HonourEdition {
  return {
    winId: `${year}-${endOn}`,
    honourId: "cup",
    label: String(year),
    year,
    endOn,
    nameAtTime: "Cup",
    status: "valid",
    result: "winner",
    note: null,
    counted: true,
    through: null,
    ...extra,
  };
}

function honour(name: string, tier: number, editions: HonourEdition[]): HonourGroup {
  return { honourId: name, name, tier, category: "team", objectKinds: [], count: editions.length, editions };
}

describe("latestWin", () => {
  it("picks the newest day across honours, not the biggest honour", () => {
    const win = latestWin([
      honour("League", 1, [edition(2026, "2026-05-16")]),
      honour("Super Cup", 3, [edition(2026, "2026-08-22")]),
    ]);
    expect(win?.honour.name).toBe("Super Cup");
    expect(win?.sameDay).toBe(0);
  });

  it("goes to the higher honour on a shared day, and counts the others", () => {
    const win = latestWin([
      honour("Game MVP", 2, [edition(2020, "2021-02-07")]),
      honour("Super Bowl", 1, [edition(2020, "2021-02-07")]),
    ]);
    expect(win?.honour.name).toBe("Super Bowl");
    expect(win?.sameDay).toBe(1);
  });

  it("ignores vacated wins and placings", () => {
    const win = latestWin([
      honour("Cup", 1, [
        edition(2026, null, { counted: false, status: "vacated" }),
        edition(2025, null, { result: "silver" }),
        edition(2024, "2024-06-01"),
      ]),
    ]);
    expect(win?.edition.endOn).toBe("2024-06-01");
  });

  it("names nothing when a win in the newest year has no date", () => {
    const honours = [honour("Cup", 1, [edition(2026, "2026-01-11")]), honour("League", 1, [edition(2026, null)])];
    expect(latestWin(honours)).toBeNull();
  });

  it("is unaffected by older wins with no date", () => {
    const win = latestWin([honour("Cup", 1, [edition(2026, "2026-01-11"), edition(1960, null)])]);
    expect(win?.edition.year).toBe(2026);
  });

  it("has nothing to show without honours", () => {
    expect(latestWin([])).toBeNull();
  });
});
