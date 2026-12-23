import { describe, expect, it } from "vitest";
import { viewShift } from "../src/viewShift";

describe("viewShift", () => {
  it("centres the trophy in the space left of a side panel", () => {
    expect(viewShift({ width: 1200, height: 800 }, { left: 804, top: 16, width: 380 })).toEqual({ x: 198, y: 0 });
  });

  it("centres the trophy in the space above a bottom sheet", () => {
    expect(viewShift({ width: 375, height: 812 }, { left: 8, top: 357, width: 359 })).toEqual({ x: 0, y: 227.5 });
  });
});
