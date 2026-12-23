import { describe, expect, it } from "vitest";
import { turnTrophy } from "../src/turn";

describe("turnTrophy", () => {
  it("follows a drag in either direction", () => {
    expect(turnTrophy(0, 100, 0, 0.016)).toBeCloseTo(1);
    expect(turnTrophy(1, -100, 0, 0.016)).toBeCloseTo(0);
  });

  it("turns at a steady rate while an arrow is held", () => {
    expect(turnTrophy(0, 0, 1, 0.5)).toBeCloseTo(1.2);
    expect(turnTrophy(0, 0, -1, 0.5)).toBeCloseTo(-1.2);
  });

  it("stays put with no input", () => {
    expect(turnTrophy(2, 0, 0, 0.5)).toBe(2);
  });
});
