import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  BASE,
  bayCentres,
  DOOR_HALF_WIDTH,
  DOOR_LEAF_TRIANGLES,
  FOYER_PLAN,
  HALL_HEIGHT,
  HALL_ROOMS,
  HALL_STAND_TRIANGLES,
  hallLamps,
  HALL_WIDTH,
  type HallPlan,
} from "@champions/cabinet-layout";
import {
  buildDoorLeaf,
  buildShell,
  LEAF_WIDTH,
  HALL_MATERIALS,
  shellTriangles,
  type End,
} from "../src/hall/hallGeometry";
import { buildStand, PLATE, STAND_MATERIALS } from "../src/hall/standGeometry";
import { bakeLight, lightmapTexture, lightmapUv, roomLight, SURFACES } from "../src/hall/lightmap";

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
        expect(Math.abs(at.getX(i))).toBeLessThanOrEqual(HALL_WIDTH / 2 + 0.001);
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

  it("is worked out once for rooms with equal plans, and separately for the rest", () => {
    const light = roomLight(FULL_ROOM, "low");
    /** Room lengths come from subtraction, so equal ones can differ in the last decimal place. */
    expect(roomLight({ ...FULL_ROOM, length: FULL_ROOM.length + 1e-12 }, "low")).toBe(light);
    expect(roomLight({ ...FULL_ROOM, slots: 5 }, "low")).not.toBe(light);
    expect(roomLight({ ...FULL_ROOM, length: 11.8 }, "low")).not.toBe(light);
    expect(roomLight(FULL_ROOM, "mid")).not.toBe(light);
  });

  it("outlives a room's texture, which is disposed of when the visitor moves on", () => {
    const first = lightmapTexture(FULL_ROOM, "low");
    first.dispose();
    const second = lightmapTexture(FULL_ROOM, "low");
    expect(second).not.toBe(first);
    expect(second.image.data).toBe(first.image.data);
  });
});

describe("buildDoorLeaf", () => {
  it.each([
    ["plain", DOOR_LEAF_TRIANGLES.low],
    ["full", DOOR_LEAF_TRIANGLES.mid],
  ] as const)("keeps a %s leaf within budget and covering half the doorway", (detail, limit) => {
    const { walnut, brass } = buildDoorLeaf(detail);
    const triangles = [walnut, brass].reduce((sum, part) => sum + part.getAttribute("position").count / 3, 0);
    expect(triangles).toBeLessThanOrEqual(limit);
    walnut.computeBoundingBox();
    expect(walnut.boundingBox!.min.x).toBeCloseTo(0);
    expect(walnut.boundingBox!.max.x).toBeCloseTo(LEAF_WIDTH);
    expect(LEAF_WIDTH).toBeGreaterThan(DOOR_HALF_WIDTH);
  });
});

describe("buildStand", () => {
  it.each([
    ["plain", HALL_STAND_TRIANGLES.low],
    ["full", HALL_STAND_TRIANGLES.mid],
  ] as const)("keeps a %s stand within budget and in the space the layout gives it", (detail, limit) => {
    const stand = buildStand(detail);
    const triangles = STAND_MATERIALS.reduce((sum, name) => sum + stand[name].getAttribute("position").count / 3, 0);
    expect(triangles).toBeLessThanOrEqual(limit);
    for (const name of STAND_MATERIALS) {
      stand[name].computeBoundingBox();
      const { min, max } = stand[name].boundingBox!;
      expect(Math.max(-min.x, max.x)).toBeLessThanOrEqual(BASE.width / 2 + 0.001);
      expect(Math.max(-min.z, max.z)).toBeLessThanOrEqual(BASE.depth / 2 + 0.001);
      expect(min.y).toBeGreaterThanOrEqual(0);
    }
    stand.stone.computeBoundingBox();
    expect(stand.stone.boundingBox!.max.y).toBeCloseTo(BASE.height + 0.28);
    expect(PLATE.front).toBeLessThan(BASE.depth / 2);
  });

  it("winds every face the way it points", () => {
    for (const detail of ["plain", "full"] as const) {
      const stand = buildStand(detail);
      for (const name of STAND_MATERIALS) {
        const [p, n] = [stand[name].getAttribute("position"), stand[name].getAttribute("normal")];
        for (let i = 0; i < p.count; i += 3) {
          const at = (j: number) => new Vector3().fromBufferAttribute(p, i + j);
          const face = at(1)
            .sub(at(0))
            .cross(at(2).sub(at(0)));
          if (face.length() < 1e-9) continue;
          expect(face.normalize().dot(new Vector3().fromBufferAttribute(n, i))).toBeGreaterThan(0);
        }
      }
    }
  });
});
