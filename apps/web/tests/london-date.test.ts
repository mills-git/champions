import { describe, expect, it } from "vitest";
import { todayInLondon } from "../lib/london-date";

const on = (instant: string) => todayInLondon(new Date(instant));

describe("todayInLondon", () => {
  it("changes at midnight GMT in winter", () => {
    expect(on("2026-01-14T23:59:59Z")).toEqual({ year: 2026, month: 1, day: 14 });
    expect(on("2026-01-15T00:00:00Z")).toEqual({ year: 2026, month: 1, day: 15 });
  });

  it("changes an hour before UTC midnight in British Summer Time", () => {
    expect(on("2026-07-14T22:59:59Z")).toEqual({ year: 2026, month: 7, day: 14 });
    expect(on("2026-07-14T23:00:00Z")).toEqual({ year: 2026, month: 7, day: 15 });
  });

  it("rolls over the year", () => {
    expect(on("2027-01-01T00:00:00Z")).toEqual({ year: 2027, month: 1, day: 1 });
  });
});
