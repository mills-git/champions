import { describe, expect, it } from "vitest";
import { groupByTier, repeatedNames } from "../lib/trophies";

const exhibit = (honourName: string, tier: number) => ({ honourName, tier });

describe("groupByTier", () => {
  it("puts the most important tier first and keeps the order within a tier", () => {
    const groups = groupByTier([exhibit("Shield", 2), exhibit("League", 1), exhibit("Cup", 1)]);
    expect(groups.map((group) => group.tier)).toEqual([1, 2]);
    expect(groups[0]?.exhibits.map((e) => e.honourName)).toEqual(["League", "Cup"]);
  });
});

describe("repeatedNames", () => {
  it("names only the honours with more than one stand", () => {
    expect(repeatedNames([exhibit("Cup", 1), exhibit("League", 1), exhibit("Cup", 1)])).toEqual(new Set(["Cup"]));
  });
});
