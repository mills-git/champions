import { describe, expect, it } from "vitest";
import {
  advanceLamps,
  ENTRANCE,
  bayCentres,
  bayEdges,
  doorEase,
  FOYER_PLAN,
  HALL_HEIGHT,
  HALL_WIDTH,
  hallDoors,
  hallLamps,
  hallLight,
  roomPlan,
  standLight,
  standSpots,
  swingDoor,
  type HallPlan,
} from "../src/hall";
import { buildLayout, type ExhibitInput } from "../src/layout";
import { MAX_DOOR_LEAVES } from "../src/budgets";
import { glidePose, GLIDE_SECONDS } from "../src/entrance";
import { visibleRooms } from "../src/visibility";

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

  it("lights the top of a stand more than its front, and the middle more than the ends", () => {
    const level = (point: { x: number; y: number; z: number }, normal: { x: number; y: number; z: number }) => {
      const { lamp, fill } = standLight(point, normal);
      return lamp + fill;
    };
    const top = level({ x: 0, y: 0.85, z: 0.3 }, UP);
    expect(top).toBeGreaterThan(level({ x: 0, y: 0.45, z: 0.6 }, { x: 0, y: 0, z: 1 }) * 1.5);
    expect(top).toBeGreaterThan(level({ x: 1.3, y: 0.85, z: 0.3 }, UP));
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

describe("hallDoors", () => {
  const many = Array.from({ length: 36 }, (_, i) => ({ ...exhibits[0]!, designId: `many-${i}` }));
  const long = buildLayout(many, HALL_WIDTH);

  it("shuts every doorway that leads to a room that isn't drawn, and no other", () => {
    expect(long.rooms.length).toBeGreaterThan(4);
    for (const tier of ["low", "mid", "desktop"] as const) {
      for (const { index: current } of long.rooms) {
        const { shells } = visibleRooms(long, current, tier);
        const doors = hallDoors(long, current);
        const edges = long.rooms.slice(0, -1).filter(({ index: i }) => shells.includes(i) || shells.includes(i + 1));
        const inner = doors.filter((door) => door.room !== ENTRANCE);
        expect(inner.map((door) => door.room)).toEqual(edges.map((room) => room.index));
        for (const { room, open } of inner) expect(open).toBe(shells.includes(room) && shells.includes(room + 1));
        // The welcome hall is drawn with the first room, and its doors with it.
        expect(doors.some((door) => door.room === ENTRANCE && door.open)).toBe(shells.includes(0));
        expect(doors.length * 2).toBeLessThanOrEqual(MAX_DOOR_LEAVES);
      }
    }
  });

  it("has only the entrance in a cabinet with one room", () => {
    expect(hallDoors(buildLayout([], HALL_WIDTH), 0)).toEqual([{ room: ENTRANCE, z: 0, open: true }]);
  });

  it("swings open over a moment and shuts at once", () => {
    let amount = 0;
    for (let i = 0; i < 30; i++) amount = swingDoor(amount, true, 1 / 60);
    expect(amount).toBeGreaterThan(0);
    expect(amount).toBeLessThan(1);
    expect(swingDoor(amount, true, 10)).toBe(1);
    expect(swingDoor(1, false, 1 / 60)).toBe(0);
    expect([doorEase(0), doorEase(1)]).toEqual([0, 1]);
  });
});

describe("the arrival", () => {
  const FRAME = 1 / 60;
  const start = layout.foyer.zFrom;

  it("lights the hall in order, only as far as the room beyond, and never goes dark again", () => {
    let lit = start;
    for (let i = 0; i < 600; i++) {
      const next = advanceLamps(lit, layout, 0, FRAME, true);
      expect(next).toBeLessThanOrEqual(lit);
      lit = next;
    }
    expect(lit).toBe(layout.rooms[1]!.zTo);
    expect(advanceLamps(-1000, layout, 0, FRAME, false)).toBe(-1000);
  });

  it("lights the room at once for anyone who skips the walk or jumps ahead", () => {
    expect(advanceLamps(start, layout, 0, FRAME, false)).toBe(layout.rooms[1]!.zTo);
    const last = layout.rooms.length - 1;
    expect(advanceLamps(layout.rooms[0]!.zTo, layout, last, FRAME, false)).toBe(layout.rooms[last]!.zTo);
  });

  it("has the entrance doors clear of the visitor before they walk through", () => {
    let [lit, amount] = [start, 0];
    for (let seconds = 0; seconds < GLIDE_SECONDS; seconds += FRAME) {
      lit = advanceLamps(lit, layout, 0, FRAME, true);
      amount = swingDoor(amount, lit <= 0, FRAME);
      const { waypoint } = glidePose(layout.foyer.start, layout.spawn, seconds);
      // Past a right angle, a leaf is folding back against the wall and out of the way.
      if (waypoint.z < 1) expect(doorEase(amount)).toBeGreaterThan(0.5);
    }
  });
});
