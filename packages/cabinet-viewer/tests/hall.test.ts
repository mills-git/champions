import { describe, expect, it } from "vitest";
import {
  bayCentres,
  FOYER_PLAN,
  HALL_HEIGHT,
  HALL_ROOMS,
  hallLamps,
  ROOM_WIDTH,
  type HallPlan,
} from "@champions/cabinet-layout";
import { buildShell, HALL_MATERIALS, shellTriangles, type End } from "../src/hall/hallGeometry";
import { bakeLight, lightmapUv, SURFACES } from "../src/hall/lightmap";

/** A full room is the longest there is: three stands a side. */
const FULL_ROOM: HallPlan = { length: 15.2, slots: 6 };
const plans: [string, HallPlan][] = [
  ["a full room", FULL_ROOM],
  ["a one-stand room", { length: 8.4, slots: 1 }],
  ["the welcome hall", FOYER_PLAN],
];
const ends: End[] = ["door", "solid"];

describe("buildShell", () => {
  it.each(plans)("keeps %s within what the budgets allow on every tier", (_, plan) => {
    for (const near of ends) {
      for (const far of ends) {
        const plain = shellTriangles(buildShell({ plan, near, far, detail: "plain" }));
        const full = shellTriangles(buildShell({ plan, near, far, detail: "full" }));
        expect(plain).toBeLessThanOrEqual(HALL_ROOMS.low.shellTriangles);
        expect(full).toBeLessThanOrEqual(HALL_ROOMS.mid.shellTriangles);
      }
    }
    expect(HALL_MATERIALS.length).toBe(HALL_ROOMS.mid.shellDraws);
  });

  it.each(plans)("stays inside the walls, floor and ceiling of %s", (_, plan) => {
    const shell = buildShell({ plan, near: "door", far: "door", detail: "full" });
    for (const material of HALL_MATERIALS) {
      const at = shell[material].getAttribute("position");
      for (let i = 0; i < at.count; i++) {
        expect(Math.abs(at.getX(i))).toBeLessThanOrEqual(ROOM_WIDTH / 2 + 0.001);
        expect(at.getY(i)).toBeGreaterThanOrEqual(-0.001);
        expect(at.getY(i)).toBeLessThanOrEqual(HALL_HEIGHT + 0.001);
      }
    }
  });
});

describe("baked light", () => {
  it("keeps every point inside its own tile", () => {
    SURFACES.forEach((surface, index) => {
      const [u, v] = lightmapUv(surface, { x: 99, y: -99, z: -99 }, FULL_ROOM);
      expect(Math.floor(u * 2)).toBe(index % 2);
      expect(Math.floor(v * 3)).toBe(Math.floor(index / 2));
    });
  });

  it("puts the brightest part of the floor where the lookup finds it", () => {
    const size = 32;
    const texels = bakeLight(FULL_ROOM, size);
    const red = (x: number, z: number) => {
      const [u, v] = lightmapUv("floor", { x, y: 0, z }, FULL_ROOM);
      return texels[(Math.floor(v * size * 3) * size * 2 + Math.floor(u * size * 2)) * 4]!;
    };
    const lit = bayCentres(FULL_ROOM)[1]!;
    expect(hallLamps(FULL_ROOM).some((lamp) => lamp.x === 0 && lamp.z === lit)).toBe(true);
    expect(red(0, lit)).toBeGreaterThan(red(0, -0.1) * 1.5);
  });
});
