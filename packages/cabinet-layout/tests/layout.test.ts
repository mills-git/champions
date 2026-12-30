import { describe, expect, it } from "vitest";
import { CLASSIC_ROOM, HALL_ROOMS, MODEL_TRIANGLE_LIMITS, TIER_BUDGETS, type Tier } from "../src/budgets";
import { moveWithCollision, resolveCircle } from "../src/collision";
import {
  buildLayout,
  describeLabels,
  findExhibit,
  firstExhibitIn,
  groupExhibitsByRoom,
  inspectPoseFor,
  isAtStand,
  MAX_SHOWN,
  nearestExhibit,
  roomAt,
  roomEntrance,
  standingSpot,
  standToInspect,
  type ExhibitInput,
  type Layout,
} from "../src/layout";
import { HALL_WIDTH } from "../src/hall";
import { canMirrorFloor, estimateLoad, fullRooms, visibleRooms } from "../src/visibility";

const PLAYER_RADIUS = 0.3;
const TIERS: Tier[] = ["low", "mid", "desktop"];

function exhibit(id: string, tier: number, count: number, model?: ExhibitInput["model"]): ExhibitInput {
  return {
    designId: id,
    honourName: id,
    designName: id,
    tier,
    objectKind: "cup",
    labels: Array.from({ length: count }, (_, i) => `${1950 + i}`),
    model,
  };
}

const pipelineModel = { lod0: { url: "/a.glb", triangles: 6224 }, lod1: { url: "/b.glb", triangles: 1132 } };
const maxModel = {
  lod0: { url: "/max0.glb", triangles: MODEL_TRIANGLE_LIMITS.lod0 },
  lod1: { url: "/max1.glb", triangles: MODEL_TRIANGLE_LIMITS.lod1 },
};

/** Real Madrid's real counts, one exhibit per trophy design. */
const realMadrid = [
  ["la-liga", 1, 36],
  ["european-cup", 1, 15],
  ["club-world-cup", 1, 5],
  ["intercontinental", 1, 3],
  ["fifa-intercontinental", 1, 1],
  ["copa-del-rey", 2, 20],
  ["super-cup", 2, 6],
  ["latin-cup", 2, 2],
  ["uefa-cup", 2, 2],
  ["ibero-american", 2, 1],
  ["supercopa", 3, 13],
  ["copa-de-la-liga", 3, 1],
  ["copa-eva-duarte", 3, 1],
].map(([id, tier, count]) => exhibit(id as string, tier as number, count as number, pipelineModel));

/** Invented, but sized like a tennis career of about 103 titles across many events. */
const federerScale = Array.from({ length: 26 }, (_, i) =>
  exhibit(`event-${i}`, 1 + (i % 3), [10, 8, 6, 5, 4, 3, 2, 1][i % 8]!),
);

/** Every exhibit as heavy as the asset gates allow, as many copies as the stand can hold. */
const worstCase = Array.from({ length: 30 }, (_, i) => exhibit(`worst-${i}`, 1 + (i % 3), 50, maxModel));

const cases: [string, Layout][] = [
  ["Real Madrid", buildLayout(realMadrid)],
  ["Federer scale", buildLayout(federerScale)],
  ["worst case", buildLayout(worstCase)],
  ["Real Madrid in the trophy hall", buildLayout(realMadrid, HALL_WIDTH)],
  ["worst case in the trophy hall", buildLayout(worstCase, HALL_WIDTH)],
];

describe("buildLayout", () => {
  it("gives the same layout whatever order the honours arrive in", () => {
    expect(buildLayout([...realMadrid].reverse())).toEqual(buildLayout(realMadrid));
  });

  it("puts honours in tier order, at most six to a room", () => {
    const layout = buildLayout(realMadrid);
    expect(layout.rooms.map((r) => r.title)).toEqual(["Major honours", "Other honours", "Minor honours"]);
    const federer = buildLayout(federerScale);
    for (const room of federer.rooms) {
      expect(federer.exhibits.filter((e) => e.roomIndex === room.index).length).toBeLessThanOrEqual(6);
    }
    expect(federer.rooms.some((r) => r.title.endsWith("(continued)"))).toBe(true);
  });

  it("keeps the full count even when the stand shows fewer copies", () => {
    const laLiga = buildLayout(realMadrid).exhibits.find((e) => e.designId === "la-liga")!;
    expect(laLiga.count).toBe(36);
    expect(laLiga.repeats.length + 1).toBe(MAX_SHOWN);
    const single = buildLayout(realMadrid).exhibits.find((e) => e.designId === "copa-eva-duarte")!;
    expect(single.repeats).toEqual([]);
  });

  it("still builds a room for an empty cabinet", () => {
    const layout = buildLayout([]);
    expect(layout.rooms).toHaveLength(1);
    expect(layout.exhibits).toEqual([]);
  });

  it.each(cases)("leaves the spawn point and every viewing spot clear in %s", (_, layout) => {
    // Phones in portrait stand 1.6m further back, so that spot must be clear too.
    const portrait = layout.exhibits.map(({ waypoint: w }) => ({
      ...w,
      x: w.x + Math.sin(w.yaw) * 1.6,
      z: w.z + Math.cos(w.yaw) * 1.6,
    }));
    for (const point of [layout.foyer.start, layout.spawn, ...layout.exhibits.map((e) => e.waypoint), ...portrait]) {
      expect(resolveCircle(point, PLAYER_RADIUS, layout.segments)).toEqual({ x: point.x, z: point.z });
    }
  });

  it.each(cases)("lets you walk from the entrance to the last room in %s", (_, layout) => {
    const last = layout.rooms[layout.rooms.length - 1]!;
    let position = { x: layout.foyer.start.x, z: layout.foyer.start.z };
    for (let step = 0; step < 2000 && roomAt(layout, position.z) < last.index; step++) {
      position = moveWithCollision(position, { x: 0, z: -0.1 }, PLAYER_RADIUS, layout.segments);
    }
    expect(roomAt(layout, position.z)).toBe(last.index);
  });

  it.each(cases)("can't walk out of the building in %s", (_, layout) => {
    let position = { x: layout.spawn.x, z: layout.spawn.z };
    for (let step = 0; step < 400; step++) {
      position = moveWithCollision(position, { x: 0, z: 0.1 }, PLAYER_RADIUS, layout.segments);
    }
    expect(position.z).toBeLessThan(layout.foyer.zFrom);
  });

  it.each(cases)("never overlaps two stands in %s", (_, layout) => {
    const spots = layout.exhibits.map((e) => `${e.base.x.toFixed(2)},${e.base.z.toFixed(2)}`);
    expect(new Set(spots).size).toBe(spots.length);
  });
});

describe("estimateLoad", () => {
  const versions = cases.flatMap(([name, layout]) => [
    [`${name}, first cabinet`, layout, () => CLASSIC_ROOM] as const,
    [`${name}, trophy hall`, layout, (tier: Tier) => HALL_ROOMS[tier]] as const,
  ]);

  it.each(versions)("stays inside every device budget in every room of %s", (_, layout, allowance) => {
    for (const tier of TIERS) {
      for (const room of layout.rooms) {
        const load = estimateLoad(layout, room.index, tier, allowance(tier));
        expect(load.drawCalls, `${tier} room ${room.index} draws`).toBeLessThanOrEqual(TIER_BUDGETS[tier].drawCalls);
        expect(load.triangles, `${tier} room ${room.index} triangles`).toBeLessThanOrEqual(
          TIER_BUDGETS[tier].triangles,
        );
      }
    }
  });

  it("only draws the current room's trophies on low-end phones", () => {
    const layout = buildLayout(federerScale);
    expect(visibleRooms(layout, 1, "low")).toEqual({ shells: [0, 1, 2], exhibitRooms: [1] });
    expect(visibleRooms(layout, 0, "mid").exhibitRooms).toEqual([0, 1]);
  });
});

describe("describeLabels", () => {
  it("lists a few and spans many", () => {
    expect(describeLabels(["2009", "2011", "2015"])).toBe("2009, 2011, 2015");
    expect(describeLabels(["1955-56", "1956-57", "2021-22", "2023-24"])).toBe("1955–56 to 2023–24");
  });
});

describe("trophy list and inspect helpers", () => {
  const layout = buildLayout(federerScale);

  it("groups every exhibit under its room with its original index", () => {
    const groups = groupExhibitsByRoom(layout);
    const flat = groups.flatMap((group) => group.exhibits);
    expect(flat).toHaveLength(layout.exhibits.length);
    for (const { exhibit, index } of flat) expect(layout.exhibits[index]).toBe(exhibit);
    for (const group of groups)
      for (const { exhibit } of group.exhibits) expect(exhibit.roomIndex).toBe(group.room.index);
  });

  it("puts the inspect camera in front of the hero trophy, looking down at it", () => {
    for (const exhibit of layout.exhibits) {
      const pose = inspectPoseFor(exhibit);
      expect(Math.hypot(pose.x - exhibit.hero.x, pose.z - exhibit.hero.z)).toBeCloseTo(0.95);
      expect(pose.yaw).toBe(exhibit.waypoint.yaw);
      expect(pose.pitch).toBeLessThan(0);
    }
  });

  it("recognises the viewing spot and finds the nearest stand", () => {
    const target = layout.exhibits[3]!;
    expect(isAtStand(target, target.waypoint.x, target.waypoint.z)).toBe(true);
    expect(isAtStand(target, layout.spawn.x, layout.spawn.z)).toBe(false);
    expect(nearestExhibit(layout, target.waypoint.x, target.waypoint.z)).toBe(3);
    expect(nearestExhibit(buildLayout([]), 0, 0)).toBe(-1);
  });
});

describe("choosing the stand to look at", () => {
  const REACH = 2.2;
  const hall = buildLayout(realMadrid, HALL_WIDTH);
  const left = hall.exhibits.findIndex((stand) => stand.waypoint.x < 0);
  const right = hall.exhibits.findIndex(
    (stand) => stand.waypoint.x > 0 && stand.waypoint.z === hall.exhibits[left]!.waypoint.z,
  );
  /** Just past the middle of the aisle, where both stands are within reach. */
  const crossing = { x: 0.4, z: hall.exhibits[left]!.waypoint.z };
  const facing = (index: number) => hall.exhibits[index]!.waypoint.yaw;

  it("opens the facing stand across the aisle rather than the last one visited", () => {
    expect(isAtStand(hall.exhibits[left]!, crossing.x, crossing.z, REACH)).toBe(true);
    expect(standToInspect(hall, { ...crossing, yaw: facing(right) }, left, REACH)).toBe(right);
    expect(standToInspect(hall, { ...crossing, yaw: facing(left) }, left, REACH)).toBe(left);
    expect(standToInspect(hall, { ...crossing, yaw: facing(left) }, -1, REACH)).toBe(left);
  });

  it("copes with a view that has turned full circle", () => {
    const yaw = facing(right) - 4 * Math.PI;
    expect(standToInspect(hall, { ...crossing, yaw }, left, REACH)).toBe(right);
  });

  it("keeps the last stand when looking along the hall", () => {
    expect(standToInspect(hall, { ...crossing, yaw: 0 }, left, REACH)).toBe(left);
    expect(standToInspect(hall, { ...crossing, yaw: 0 }, right, REACH)).toBe(right);
  });

  it("opens the stand a phone was taken to, even after drifting over the centre line", () => {
    hall.exhibits.forEach((stand, index) => {
      const spot = standingSpot(stand, true);
      for (const drift of [-0.1, 0, 0.1]) {
        expect(standToInspect(hall, { ...spot, x: spot.x + drift }, index, REACH)).toBe(index);
      }
    });
  });

  it("finds nothing away from every stand, or in an empty cabinet", () => {
    expect(standToInspect(hall, { x: 0, z: 50, yaw: 0 }, left, REACH)).toBe(-1);
    expect(standToInspect(buildLayout([]), { x: 0, z: 0, yaw: 0 }, -1, REACH)).toBe(-1);
  });

  it("changes nothing in the first cabinet, whose aisle is too wide to reach both sides", () => {
    const wide = buildLayout(realMadrid);
    const { zTo } = wide.rooms.at(-1)!;
    for (let z = 0; z > zTo; z -= 0.7) {
      for (let x = -4; x <= 4; x += 0.5) {
        const nearest = nearestExhibit(wide, x, z);
        const atNearest = isAtStand(wide.exhibits[nearest]!, x, z, REACH);
        for (const [current, stand] of wide.exhibits.entries()) {
          const expected = isAtStand(stand, x, z, REACH) ? current : atNearest ? nearest : -1;
          for (const yaw of [0, 1.5, 3, 4.5]) {
            if (standToInspect(wide, { x, z, yaw }, current, REACH) !== expected) {
              expect.fail(`stand ${current} from ${x}, ${z}, turned ${yaw}`);
            }
          }
        }
      }
    }
  });
});

describe("jumping to a stand", () => {
  const layout = buildLayout([exhibit("a", 1, 3), exhibit("b", 2, 1)]);

  it("finds a stand by its design, and nothing for an unknown one", () => {
    expect(layout.exhibits[findExhibit(layout, "b")]?.designId).toBe("b");
    expect(findExhibit(layout, "nope")).toBe(-1);
    expect(findExhibit(layout, null)).toBe(-1);
  });

  it("stands at the viewing spot, further back on a tall screen", () => {
    const stand = layout.exhibits[0]!;
    const wide = standingSpot(stand, false);
    const tall = standingSpot(stand, true);
    expect(wide).toEqual(stand.waypoint);
    expect(Math.abs(tall.x - stand.base.x)).toBeGreaterThan(Math.abs(wide.x - stand.base.x));
    expect(tall.z).toBeCloseTo(wide.z);
  });
});

describe("jumping to a room", () => {
  it.each(cases)("stands just inside each room, clear of walls and stands, in %s", (_, layout) => {
    for (const room of layout.rooms) {
      const point = roomEntrance(layout, room.index);
      expect(roomAt(layout, point.z)).toBe(room.index);
      expect(resolveCircle(point, PLAYER_RADIUS, layout.segments)).toEqual({ x: point.x, z: point.z });
    }
    expect(roomEntrance(layout, 0)).toEqual(layout.spawn);
  });

  it.each(cases)("knows each room's first stand in %s", (_, layout) => {
    for (const { room, exhibits } of groupExhibitsByRoom(layout)) {
      expect(firstExhibitIn(layout, room.index)).toBe(exhibits[0]!.index);
    }
    expect(firstExhibitIn(buildLayout([]), 0)).toBe(-1);
  });
});

describe("fullRooms", () => {
  const inHall = (honours: ExhibitInput[], room: number, tier: Tier) =>
    fullRooms(buildLayout(honours, HALL_WIDTH), room, tier, HALL_ROOMS[tier]);

  it("fills the rooms either side where the device can cope", () => {
    expect(inHall(realMadrid, 1, "desktop")).toEqual([0, 1, 2]);
    expect(inHall(realMadrid, 1, "mid")).toEqual([0, 1, 2]);
    expect(inHall(realMadrid, 0, "mid")).toEqual([0, 1]);
    expect(inHall(worstCase, 2, "desktop")).toEqual([1, 2, 3]);
  });

  it("falls back to the current room when a cabinet is too heavy, and always on low-end phones", () => {
    expect(inHall(worstCase, 2, "mid")).toEqual([2]);
    expect(inHall(realMadrid, 1, "low")).toEqual([1]);
  });

  it.each(cases)("stays inside every device budget with the rooms of %s filled", (_, layout) => {
    for (const tier of TIERS) {
      for (const { index } of layout.rooms) {
        const full = fullRooms(layout, index, tier, HALL_ROOMS[tier]);
        const load = estimateLoad(layout, index, tier, HALL_ROOMS[tier], full);
        expect(load.drawCalls, `${tier} room ${index} draws`).toBeLessThanOrEqual(TIER_BUDGETS[tier].drawCalls);
        expect(load.triangles, `${tier} room ${index} triangles`).toBeLessThanOrEqual(TIER_BUDGETS[tier].triangles);
      }
    }
  });
});

describe("canMirrorFloor", () => {
  const mirrors = (honours: ExhibitInput[], tier: Tier) =>
    canMirrorFloor(buildLayout(honours, HALL_WIDTH), tier, HALL_ROOMS[tier]);

  it("polishes the floor on computers but not phones", () => {
    expect(TIERS.filter((tier) => mirrors(realMadrid, tier))).toEqual(["desktop"]);
  });

  it("leaves it out of a cabinet too heavy to draw twice", () => {
    expect(mirrors(worstCase, "desktop")).toBe(false);
  });
});
