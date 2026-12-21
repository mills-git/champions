import { describe, expect, it } from "vitest";
import { detectTier } from "../src/tier";

describe("detectTier", () => {
  it("treats non-touch devices as desktop", () => {
    expect(detectTier({ isTouch: false, cores: 4 })).toBe("desktop");
  });

  it("treats a phone with 8 cores and no memory signal as mid", () => {
    expect(detectTier({ isTouch: true, cores: 8 })).toBe("mid");
  });

  it("treats a phone with little memory as low", () => {
    expect(detectTier({ isTouch: true, cores: 8, deviceMemoryGb: 2 })).toBe("low");
  });

  it("treats a phone with few cores as low", () => {
    expect(detectTier({ isTouch: true, cores: 4, deviceMemoryGb: 8 })).toBe("low");
  });
});
