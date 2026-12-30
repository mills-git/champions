import { describe, expect, it } from "vitest";
import {
  bayCentres,
  bayEdges,
  FOYER_PLAN,
  HALL_HEIGHT,
  HALL_WIDTH,
  hallLamps,
  hallLight,
  roomPlan,
  standSpots,
  type HallPlan,
} from "../src/hall";
import { buildLayout, type ExhibitInput } from "../src/layout";

const exhibits: ExhibitInput[] = Array.from({ length: 9 }, (_, i) => ({
  designId: `design-${i}`,
  honourName: `Honour ${i}`,
  designName: "Trophy",
  tier: 1,
  objectKind: "cup",
  labels: ["2001"],
}));
const layout = buildLayout(exhibits, HALL_WIDTH);
const plans: [string, HallPlan][] = [
  ["a full room", roomPlan(layout, 0)],
  ["a part-filled room", roomPlan(layout, 1)],
  ["an empty cabinet", roomPlan(buildLayout([], HALL_WIDTH), 0)],
  ["the welcome hall", FOYER_PLAN],
];

const UP = { x: 0, y: 1, z: 0 };

describe("hall plans", () => {
  it("puts every bay where the layout puts its stands", () => {
    for (const room of layout.rooms) {
      const spots = standSpots(roomPlan(layout, room.index)).map(({ x, z }) => [x, z + room.zFrom]);
      const stands = layout.exhibits.filter((e) => e.roomIndex === room.index).map((e) => [e.base.x, e.base.z]);
      expect(spots.length).toBe(stands.length);
      spots.forEach(([x, z], i) => {
        expect(x).toBeCloseTo(stands[i]![0]!);
        expect(z).toBeCloseTo(stands[i]![1]!);
      });
    }
  });

  it.each(plans)("keeps bays and lamps inside %s", (_, plan) => {
    expect(bayEdges(plan)).toHaveLength(bayCentres(plan).length + 1);
    for (const z of bayEdges(plan)) {
      expect(z).toBeLessThan(0);
      expect(z).toBeGreaterThan(-plan.length);
    }
    for (const lamp of hallLamps(plan)) {
      expect(Math.abs(lamp.x)).toBeLessThan(HALL_WIDTH / 2);
      expect(lamp.y).toBeLessThan(HALL_HEIGHT);
    }
  });
});

describe("hallLight", () => {
  const plan = roomPlan(layout, 0);
  const light = hallLight(plan);
  const total = (point: { x: number; y: number; z: number }, normal: { x: number; y: number; z: number }) => {
    const { lamp, fill } = light(point, normal);
    return lamp + fill;
  };

  it("is brightest on the wall behind a stand, and dimmer between two", () => {
    const facingIn = { x: 1, y: 0, z: 0 };
    const [first, second] = bayCentres(plan);
    const behind = total({ x: -HALL_WIDTH / 2, y: 1.6, z: first! }, facingIn);
    const between = total({ x: -HALL_WIDTH / 2, y: 1.6, z: (first! + second!) / 2 }, facingIn);
    expect(behind).toBeGreaterThan(between * 1.5);
  });

  it("darkens corners", () => {
    const corner = total({ x: -4.75, y: 0, z: -0.05 }, UP);
    expect(corner).toBeLessThan(total({ x: 0, y: 0, z: bayCentres(plan)[0]! }, UP) / 2);
  });

  it("gives the same light every time, and never a negative one", () => {
    for (let z = 0; z >= -plan.length; z -= 0.5) {
      const point = { x: 2, y: 0, z };
      expect(hallLight(plan)(point, UP)).toEqual(light(point, UP));
      expect(total(point, UP)).toBeGreaterThan(0);
    }
  });
});
