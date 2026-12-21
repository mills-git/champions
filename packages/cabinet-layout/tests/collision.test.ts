import { describe, expect, it } from "vitest";
import { moveWithCollision, rectSegments, resolveCircle, type Segment } from "../src/collision";

const RADIUS = 0.3;
const wall: Segment = { a: { x: -5, z: 0 }, b: { x: 5, z: 0 } };

describe("resolveCircle", () => {
  it("leaves a clear position alone", () => {
    expect(resolveCircle({ x: 0, z: 1 }, RADIUS, [wall])).toEqual({ x: 0, z: 1 });
  });

  it("pushes an overlapping circle out to exactly one radius", () => {
    const result = resolveCircle({ x: 0, z: 0.1 }, RADIUS, [wall]);
    expect(result.z).toBeCloseTo(RADIUS);
  });

  it("escapes when dead centre on a wall", () => {
    const result = resolveCircle({ x: 1, z: 0 }, RADIUS, [wall]);
    expect(Math.abs(result.z)).toBeCloseTo(RADIUS);
  });

  it("pushes away from a segment end", () => {
    const result = resolveCircle({ x: 5.1, z: 0 }, RADIUS, [wall]);
    expect(Math.hypot(result.x - 5, result.z)).toBeCloseTo(RADIUS);
  });
});

describe("moveWithCollision", () => {
  it("moves freely in open space", () => {
    const result = moveWithCollision({ x: 0, z: 1 }, { x: 1, z: 0 }, RADIUS, [wall]);
    expect(result.x).toBeCloseTo(1);
    expect(result.z).toBeCloseTo(1);
  });

  it("does not tunnel through a wall on a huge frame delta", () => {
    const result = moveWithCollision({ x: 0, z: 1 }, { x: 0, z: -10 }, RADIUS, [wall]);
    expect(result.z).toBeGreaterThan(0);
  });

  it("slides along a wall when moving diagonally into it", () => {
    const result = moveWithCollision({ x: 0, z: 0.31 }, { x: 1, z: -1 }, RADIUS, [wall]);
    expect(result.x).toBeCloseTo(1);
    expect(result.z).toBeCloseTo(RADIUS);
  });

  it("is held out of a corner by two walls", () => {
    const corner: Segment[] = [wall, { a: { x: 0, z: -5 }, b: { x: 0, z: 5 } }];
    const result = moveWithCollision({ x: 1, z: 1 }, { x: -2, z: -2 }, RADIUS, corner);
    expect(result.x).toBeCloseTo(RADIUS);
    expect(result.z).toBeCloseTo(RADIUS);
  });
});

describe("rectSegments", () => {
  it("blocks entry into a plinth from any side", () => {
    const plinth = rectSegments(0, 0, 1, 1);
    for (const [x, z] of [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ] as const) {
      const result = moveWithCollision({ x, z }, { x: -x, z: -z }, RADIUS, plinth);
      expect(Math.max(Math.abs(result.x), Math.abs(result.z))).toBeGreaterThanOrEqual(0.5 + RADIUS - 1e-6);
    }
  });
});
