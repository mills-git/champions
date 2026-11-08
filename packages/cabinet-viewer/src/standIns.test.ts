import { describe, expect, it } from "vitest";
import { MAX_PARTS, STAND_IN_TRIANGLES } from "@champions/cabinet-layout";
import { countTriangles, standInParts } from "./standIns";

const KINDS = ["cup", "plate", "shield", "figurative", "ball", "ring", "jacket", "medal", "belt", "plaque", "unknown"];

describe("standInParts", () => {
  it.each(KINDS)("keeps a %s inside the budgets the estimator assumes", (kind) => {
    const lod0 = standInParts(kind, 0);
    const lod1 = standInParts(kind, 1);
    expect(countTriangles(lod0)).toBeLessThanOrEqual(STAND_IN_TRIANGLES.lod0);
    expect(countTriangles(lod1)).toBeLessThanOrEqual(STAND_IN_TRIANGLES.lod1);
    expect(lod0.length).toBeLessThanOrEqual(MAX_PARTS);
    expect(lod1.length).toBeLessThanOrEqual(MAX_PARTS);
  });

  it("builds each stand-in once and reuses it", () => {
    expect(standInParts("ball", 0)).toBe(standInParts("ball", 0));
  });
});
