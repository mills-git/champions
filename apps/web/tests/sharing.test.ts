import { describe, expect, it } from "vitest";
import { profileCardText, profileDescription } from "../lib/sharing";

describe("profile descriptions", () => {
  it("use the summary where there is one", () => {
    expect(profileDescription({ displayName: "Ann", summary: "A great.", total: 3 })).toBe("A great.");
  });

  it("count the honours where there isn't", () => {
    expect(profileDescription({ displayName: "Ann", summary: null, total: 1 })).toBe(
      "Ann: 1 honour, listed with sources.",
    );
  });
});

describe("share cards", () => {
  it("name the two biggest honours that count", () => {
    const honours = [
      { name: "Cup", count: 0 },
      { name: "League", count: 4 },
      { name: "Shield", count: 2 },
      { name: "Plate", count: 1 },
    ];
    expect(profileCardText({ displayName: "Ann", sportName: "Football", total: 7, honours })).toEqual({
      eyebrow: "Football",
      title: "Ann",
      headline: "7 honours",
      details: ["4 × League", "2 × Shield"],
    });
  });
});
