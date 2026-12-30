import { rectSegments, type Segment } from "./collision";

export type ModelRef = { url: string; triangles: number };

export type ExhibitInput = {
  /** One exhibit per trophy design, so a redesigned trophy gets its own stand. */
  designId: string;
  honourName: string;
  designName: string;
  tier: number;
  objectKind: string;
  /** "winner" for most designs, or a placing such as "bronze", which sets a medal's metal. */
  placement?: string;
  /** Edition labels, oldest first, such as "1955-56". */
  labels: string[];
  model?: { lod0: ModelRef; lod1: ModelRef };
};

export type Transform = { x: number; y: number; z: number; yaw: number; scale: number };

export type PlacedExhibit = ExhibitInput & {
  roomIndex: number;
  count: number;
  base: { x: number; z: number; yaw: number };
  hero: Transform;
  /** Ordered front to back, so a smaller device can drop copies from the end. */
  repeats: Transform[];
  plaque: Transform;
  waypoint: Waypoint;
};

export type Room = { index: number; title: string; zFrom: number; zTo: number };
export type Waypoint = { x: number; z: number; yaw: number };

/** The welcome hall in front of the first room. It reaches from z = zFrom to the first doorway at z = 0. */
export type Foyer = { zFrom: number; start: Waypoint };

export type Layout = {
  width: number;
  height: number;
  rooms: Room[];
  exhibits: PlacedExhibit[];
  segments: Segment[];
  foyer: Foyer;
  spawn: Waypoint;
};

export const ROOM_WIDTH = 12;
export const ROOM_HEIGHT = 3.6;
export const DOOR_HALF_WIDTH = 1.4;
export const DOOR_HEIGHT = 2.7;
export const BASE = { width: 2.6, depth: 1.3, height: 0.85 } as const;

const PER_SIDE = 3;
const PER_ROOM = PER_SIDE * 2;
export const SLOT_SPACING = 3.4;
export const ENTRY_MARGIN = 3;
const EXIT_MARGIN = 2;
const WALL_GAP = 0.1;
/** How far the middle of a stand is from the middle of a room of this width. */
export const standCentreX = (roomWidth: number) => roomWidth / 2 - WALL_GAP - BASE.depth / 2;
const VIEWING_DISTANCE = 2.4;
const REPEAT_SCALE = 0.5;
const PORTRAIT_STEP_BACK = 1.6;
const DOORWAY_INSET = 1.5;
export const FOYER_LENGTH = 6;
/** How far in front of the back wall a visitor starts. */
const FOYER_START_INSET = 1;

const TIER_TITLES: Record<number, string> = {
  1: "Major honours",
  2: "Other honours",
  3: "Minor honours",
};

/** Positions on the stand, in the stand's own frame: f towards the aisle, s along the wall. */
const HERO_SLOT = { f: 0.3, s: 0, y: BASE.height, scale: 1 };
const REPEAT_SLOTS = [
  ...[-0.68, 0.68, -1.06, 1.06].map((s) => ({ f: 0.3, s, y: BASE.height })),
  ...[-0.9, -0.45, 0, 0.45, 0.9].map((s) => ({ f: -0.15, s, y: BASE.height + 0.14 })),
  ...[-0.9, -0.45, 0, 0.45, 0.9].map((s) => ({ f: -0.48, s, y: BASE.height + 0.28 })),
];
export const MAX_SHOWN = REPEAT_SLOTS.length + 1;

function sortExhibits(exhibits: ExhibitInput[]): ExhibitInput[] {
  return [...exhibits].sort(
    (a, b) =>
      a.tier - b.tier ||
      b.labels.length - a.labels.length ||
      a.honourName.localeCompare(b.honourName) ||
      a.designId.localeCompare(b.designId),
  );
}

/** Groups exhibits into rooms by tier, with at most six to a room. */
function planRooms(exhibits: ExhibitInput[]): { title: string; exhibits: ExhibitInput[] }[] {
  const rooms: { title: string; exhibits: ExhibitInput[] }[] = [];
  for (const tier of [...new Set(exhibits.map((e) => e.tier))]) {
    const inTier = exhibits.filter((e) => e.tier === tier);
    for (let i = 0; i < inTier.length; i += PER_ROOM) {
      const title = TIER_TITLES[tier] ?? "Honours";
      rooms.push({ title: i === 0 ? title : `${title} (continued)`, exhibits: inTier.slice(i, i + PER_ROOM) });
    }
  }
  return rooms.length > 0 ? rooms : [{ title: "Honours", exhibits: [] }];
}

function endWall(z: number, roomWidth: number, withDoor: boolean): Segment[] {
  const left = -roomWidth / 2;
  const right = roomWidth / 2;
  if (!withDoor) return [{ a: { x: left, z }, b: { x: right, z } }];
  return [
    { a: { x: left, z }, b: { x: -DOOR_HALF_WIDTH, z } },
    { a: { x: DOOR_HALF_WIDTH, z }, b: { x: right, z } },
  ];
}

/**
 * Turns honours into a walkable cabinet. The same input always gives the same layout,
 * so a cabinet only changes when its honours do. Each version of the cabinet has its own room width.
 */
export function buildLayout(input: ExhibitInput[], roomWidth = ROOM_WIDTH): Layout {
  const left = -roomWidth / 2;
  const right = roomWidth / 2;
  const planned = planRooms(sortExhibits(input));
  const rooms: Room[] = [];
  const exhibits: PlacedExhibit[] = [];
  const segments: Segment[] = [];

  let zFrom = 0;
  planned.forEach((plan, index) => {
    const rows = Math.max(1, Math.ceil(plan.exhibits.length / 2));
    const zTo = zFrom - (ENTRY_MARGIN + rows * SLOT_SPACING + EXIT_MARGIN);
    rooms.push({ index, title: plan.title, zFrom, zTo });

    segments.push(
      { a: { x: left, z: zFrom }, b: { x: left, z: zTo } },
      { a: { x: right, z: zFrom }, b: { x: right, z: zTo } },
      ...endWall(zTo, roomWidth, index < planned.length - 1),
    );
    if (index === 0) {
      segments.push(
        ...endWall(zFrom, roomWidth, true),
        { a: { x: left, z: FOYER_LENGTH }, b: { x: left, z: zFrom } },
        { a: { x: right, z: FOYER_LENGTH }, b: { x: right, z: zFrom } },
        ...endWall(FOYER_LENGTH, roomWidth, false),
      );
    }

    plan.exhibits.forEach((exhibit, slot) => {
      const onLeft = slot % 2 === 0;
      const front = { x: onLeft ? 1 : -1, z: 0 };
      const along = { x: -front.z, z: front.x };
      const centre = {
        x: (onLeft ? -1 : 1) * standCentreX(roomWidth),
        z: zFrom - ENTRY_MARGIN - SLOT_SPACING / 2 - Math.floor(slot / 2) * SLOT_SPACING,
      };
      const yaw = Math.atan2(front.x, front.z);
      const place = (f: number, s: number, y: number, scale: number): Transform => ({
        x: centre.x + front.x * f + along.x * s,
        y,
        z: centre.z + front.z * f + along.z * s,
        yaw,
        scale,
      });

      segments.push(...rectSegments(centre.x, centre.z, BASE.depth, BASE.width));
      const count = exhibit.labels.length;
      exhibits.push({
        ...exhibit,
        roomIndex: index,
        count,
        base: { x: centre.x, z: centre.z, yaw },
        hero: place(HERO_SLOT.f, HERO_SLOT.s, HERO_SLOT.y, HERO_SLOT.scale),
        repeats: REPEAT_SLOTS.slice(0, Math.min(count, MAX_SHOWN) - 1).map((p) => place(p.f, p.s, p.y, REPEAT_SCALE)),
        plaque: place(BASE.depth / 2 + 0.005, 0, 0.45, 1),
        waypoint: {
          x: centre.x + front.x * VIEWING_DISTANCE,
          z: centre.z + front.z * VIEWING_DISTANCE,
          yaw,
        },
      });
    });

    zFrom = zTo;
  });

  return {
    width: roomWidth,
    height: ROOM_HEIGHT,
    rooms,
    exhibits,
    segments,
    foyer: { zFrom: FOYER_LENGTH, start: { x: 0, z: FOYER_LENGTH - FOYER_START_INSET, yaw: 0 } },
    spawn: { x: 0, z: -DOORWAY_INSET, yaw: 0 },
  };
}

export function roomAt(layout: Layout, z: number): number {
  const index = layout.rooms.findIndex((room) => z <= room.zFrom && z > room.zTo);
  if (index >= 0) return index;
  return z > 0 ? 0 : layout.rooms.length - 1;
}

/** Just inside a room's doorway, looking down it. The first room's is the spawn point. */
export function roomEntrance(layout: Layout, room: number): Waypoint {
  return { x: 0, z: layout.rooms[room]!.zFrom - DOORWAY_INSET, yaw: 0 };
}

/** The index in `layout.exhibits` of a room's first stand, or -1. Exhibits are stored in room order. */
export function firstExhibitIn(layout: Layout, room: number): number {
  return layout.exhibits.findIndex((exhibit) => exhibit.roomIndex === room);
}

/** "2009, 2011, 2015" for a few, "1955–56 to 2023–24" for many. */
export function describeLabels(labels: string[]): string {
  const pretty = labels.map((label) => label.replace("-", "–"));
  if (pretty.length <= 3) return pretty.join(", ");
  return `${pretty[0]} to ${pretty[pretty.length - 1]}`;
}

export type RoomGroup = { room: Room; exhibits: { exhibit: PlacedExhibit; index: number }[] };

/** Exhibits grouped under their room, each keeping its index in `layout.exhibits`. */
export function groupExhibitsByRoom(layout: Layout): RoomGroup[] {
  return layout.rooms
    .map((room) => ({
      room,
      exhibits: layout.exhibits
        .map((exhibit, index) => ({ exhibit, index }))
        .filter((entry) => entry.exhibit.roomIndex === room.index),
    }))
    .filter((group) => group.exhibits.length > 0);
}

export type InspectPose = { x: number; y: number; z: number; yaw: number; pitch: number };

const INSPECT_DISTANCE = 0.95;
const INSPECT_PORTRAIT_SCALE = 2.2;
const INSPECT_EYE_RISE = 0.3;
const INSPECT_LOOK_RISE = 0.22;
/** Aimed higher on a tall view, so the tallest cups keep their tops above the bottom sheet. */
const INSPECT_PORTRAIT_LOOK_RISE = 0.38;

/** A close-up camera pose in front of an exhibit's hero trophy, looking at it. */
export function inspectPoseFor(exhibit: PlacedExhibit, portrait = false): InspectPose {
  const { x, y, z, yaw } = exhibit.hero;
  /** A tall, narrow view sees less sideways, and the panel takes its lower half, so it stands off. */
  const distance = INSPECT_DISTANCE * (portrait ? INSPECT_PORTRAIT_SCALE : 1);
  const camera = {
    x: x + Math.sin(yaw) * distance,
    y: y + INSPECT_EYE_RISE,
    z: z + Math.cos(yaw) * distance,
  };
  const drop = y + (portrait ? INSPECT_PORTRAIT_LOOK_RISE : INSPECT_LOOK_RISE) - camera.y;
  return { ...camera, yaw, pitch: Math.atan2(drop, distance) };
}

/** The index of a design's stand in `layout.exhibits`, or -1. Links name a trophy by its design. */
export function findExhibit(layout: Layout, designId: string | null): number {
  return layout.exhibits.findIndex((exhibit) => exhibit.designId === designId);
}

/** Where to put someone who jumps to a stand. A tall, narrow view sees less sideways, so it steps back. */
export function standingSpot(exhibit: PlacedExhibit, portrait: boolean): Waypoint {
  const { x, z, yaw } = exhibit.waypoint;
  const back = portrait ? PORTRAIT_STEP_BACK : 0;
  return { x: x + Math.sin(yaw) * back, z: z + Math.cos(yaw) * back, yaw };
}

/** Whether a player at (x, z) is standing at the exhibit's viewing spot. */
export function isAtStand(exhibit: PlacedExhibit, x: number, z: number, tolerance = 0.6): boolean {
  return Math.hypot(exhibit.waypoint.x - x, exhibit.waypoint.z - z) <= tolerance;
}

/**
 * The exhibit a visitor means when they ask to look closer, or -1 with none in reach.
 * In a narrow hall two facing stands can both be in reach, so the one they are turned towards wins.
 */
export function standToInspect(layout: Layout, visitor: Waypoint, current: number, reach: number): number {
  const { x, z, yaw } = visitor;
  const inReach = layout.exhibits.flatMap((exhibit, index) => (isAtStand(exhibit, x, z, reach) ? [index] : []));
  const faced = inReach.filter((index) => Math.cos(yaw - layout.exhibits[index]!.waypoint.yaw) > 1e-6);
  const choices = faced.length > 0 ? faced : inReach;
  if (choices.includes(current)) return current;
  const distance = (index: number) => {
    const { waypoint } = layout.exhibits[index]!;
    return Math.hypot(waypoint.x - x, waypoint.z - z);
  };
  return choices.reduce((best, index) => (best < 0 || distance(index) < distance(best) ? index : best), -1);
}

/** The exhibit whose viewing spot is nearest (x, z), or -1 when the cabinet is empty. */
export function nearestExhibit(layout: Layout, x: number, z: number): number {
  let best = -1;
  let bestDistance = Infinity;
  layout.exhibits.forEach((exhibit, index) => {
    const distance = Math.hypot(exhibit.waypoint.x - x, exhibit.waypoint.z - z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}
