import { describe, expect, it } from "vitest";
import { buildLayout, type ExhibitInput } from "../src/layout";
import { floorPlan } from "../src/map";

const BOX = { width: 100, height: 240 };

const cabinet = (designs: number) =>
  buildLayout(
    Array.from({ length: designs }, (_, i): ExhibitInput => ({
      designId: `${i}`,
      honourName: `${i}`,
      designName: `${i}`,
      tier: 1,
      objectKind: "cup",
      labels: ["2000"],
    })),
  );

describe("floor plan", () => {
  it("fits a long cabinet inside the box", () => {
    const plan = floorPlan(cabinet(24), BOX);
    expect(plan.height).toBeCloseTo(BOX.height);
    for (const { from, to } of plan.walls) {
      for (const { x, y } of [from, to]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(plan.width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(plan.height);
      }
    }
  });

  it("draws a short cabinet to scale rather than stretching it", () => {
    const plan = floorPlan(cabinet(1), BOX);
    const [stand] = plan.stands;
    expect(plan.height).toBeLessThan(BOX.height);
    expect(stand!.width / stand!.height).toBeCloseTo(1.3 / 2.6);
  });

  it("puts the entrance at the bottom and keeps left on the left", () => {
    const layout = cabinet(2);
    const plan = floorPlan(layout, BOX);
    const start = plan.locate(layout.foyer.start);
    const spawn = plan.locate(layout.spawn);
    const [left, right] = plan.stands;
    expect(start.y).toBeGreaterThan(spawn.y);
    expect(start.x).toBeCloseTo(plan.width / 2);
    expect(left!.x).toBeLessThan(plan.width / 2);
    expect(right!.x).toBeGreaterThan(plan.width / 2);
  });

  it("points the arrow the way the visitor faces", () => {
    const plan = floorPlan(cabinet(24), BOX);
    const facing = (yaw: number) => plan.locate({ x: 0, z: 0, yaw }).angle;
    expect(facing(0)).toBeCloseTo(0);
    expect(facing(-Math.PI / 2)).toBeCloseTo(90);
    expect(facing(Math.PI / 2)).toBeCloseTo(-90);
    expect(Math.abs(facing(Math.PI))).toBeCloseTo(180);
  });

  it("leans a diagonal towards the side when the length is squashed", () => {
    const plan = floorPlan(cabinet(24), BOX);
    expect(plan.locate({ x: 0, z: 0, yaw: -Math.PI / 4 }).angle).toBeGreaterThan(45);
  });

  it("draws an empty cabinet", () => {
    const plan = floorPlan(cabinet(0), BOX);
    expect(plan.stands).toEqual([]);
    expect(plan.walls.length).toBeGreaterThan(0);
  });
});
