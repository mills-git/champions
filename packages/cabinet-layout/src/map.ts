import { BASE, HALL_WIDTH, type Layout, type Waypoint } from "./layout";

/** Room around the plan, so the outer walls and the arrow aren't clipped. */
const PADDING = 6;

export type MapBox = { width: number; height: number };
export type MapPoint = { x: number; y: number };

export type FloorPlan = MapBox & {
  walls: { from: MapPoint; to: MapPoint }[];
  stands: (MapPoint & MapBox)[];
  /** Where a visitor is drawn, and which way they face in degrees clockwise from up. */
  locate: (visitor: Waypoint) => MapPoint & { angle: number };
};

/**
 * A top-down plan of a cabinet, fitted inside `box`, with the entrance at the bottom. A hall is far
 * longer than it is wide, so a long one is squashed along its length rather than drawn as a sliver.
 */
export function floorPlan(layout: Layout, box: MapBox): FloorPlan {
  const far = layout.rooms[layout.rooms.length - 1]!.zTo;
  const length = layout.foyer.zFrom - far;
  const across = (box.width - PADDING * 2) / HALL_WIDTH;
  const along = Math.min(across, (box.height - PADDING * 2) / length);
  const point = (x: number, z: number): MapPoint => ({
    x: PADDING + (x + HALL_WIDTH / 2) * across,
    y: PADDING + (z - far) * along,
  });

  return {
    width: box.width,
    height: length * along + PADDING * 2,
    walls: layout.segments.map(({ a, b }) => ({ from: point(a.x, a.z), to: point(b.x, b.z) })),
    stands: layout.exhibits.map(({ base }) => ({
      ...point(base.x - BASE.depth / 2, base.z - BASE.width / 2),
      width: BASE.depth * across,
      height: BASE.width * along,
    })),
    /** The facing is squashed like the plan, so the arrow points at what the visitor is looking at. */
    locate: ({ x, z, yaw }) => ({
      ...point(x, z),
      angle: (Math.atan2(-Math.sin(yaw) * across, Math.cos(yaw) * along) * 180) / Math.PI,
    }),
  };
}
