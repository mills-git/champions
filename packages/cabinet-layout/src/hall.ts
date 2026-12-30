import {
  BASE,
  ENTRY_MARGIN,
  FOYER_LENGTH,
  SLOT_SPACING,
  standCentreX,
  type Layout,
  type PlacedExhibit,
} from "./layout";

/**
 * The trophy hall (the second cabinet) has the first one's floor plan, in taller and narrower rooms.
 * Build its layout with `HALL_WIDTH`.
 * Positions here are in a room's own frame: x across, y up, and z from 0 at its entrance to -length.
 */
export const HALL_HEIGHT = 4.8;
export const HALL_WIDTH = 9.6;

const STAND_CENTRE_X = standCentreX(HALL_WIDTH);

/** Rooms with equal plans look identical, so their light is worked out once. */
export type HallPlan = {
  length: number;
  /** Stands in the room, filled left, right, then further in. */
  slots: number;
};

export type Vec3 = { x: number; y: number; z: number };

export const FOYER_PLAN: HallPlan = { length: FOYER_LENGTH, slots: 0 };

export function roomPlan(layout: Layout, index: number): HallPlan {
  const room = layout.rooms[index]!;
  return {
    length: room.zFrom - room.zTo,
    slots: layout.exhibits.filter((exhibit) => exhibit.roomIndex === index).length,
  };
}

/** The middle of each bay, the stretch of wall one stand takes up. A room without stands has a single bay. */
export function bayCentres(plan: HallPlan): number[] {
  const rows = Math.ceil(plan.slots / 2);
  if (rows === 0) return [-plan.length / 2];
  return Array.from({ length: rows }, (_, row) => -(ENTRY_MARGIN + SLOT_SPACING / 2 + row * SLOT_SPACING));
}

/** Where a pilaster stands on each side wall and a beam crosses the ceiling. */
export function bayEdges(plan: HallPlan): number[] {
  const centres = bayCentres(plan);
  return [...centres.map((z) => z + SLOT_SPACING / 2), centres[centres.length - 1]! - SLOT_SPACING / 2];
}

/** The middle of each stand on the floor. */
export function standSpots(plan: HallPlan): { x: number; z: number }[] {
  const centres = bayCentres(plan);
  return Array.from({ length: plan.slots }, (_, slot) => ({
    x: (slot % 2 === 0 ? -1 : 1) * STAND_CENTRE_X,
    z: centres[Math.floor(slot / 2)]!,
  }));
}

export type Lamp = Vec3 & {
  aim: Vec3;
  strength: number;
  /** Cosines of the angles where the beam starts to fade and where it ends. */
  inner: number;
  outer: number;
};

const LAMP_Y = HALL_HEIGHT - 0.06;
/** Far enough out from the wall to light the front of a trophy. */
const STAND_LAMP_X = STAND_CENTRE_X - 1.7;

const STAND_BEAM = { strength: 26, inner: 0.99, outer: 0.84 };
const AISLE_BEAM = { strength: 9, inner: 0.9, outer: 0.55 };
const STAND_AIM_Y = BASE.height + 0.3;

/** One lamp for each stand, a softer one over the aisle in each bay, and in the welcome hall one on the name. */
export function hallLamps(plan: HallPlan): Lamp[] {
  const stands = standSpots(plan).map(({ x, z }) => ({
    x: Math.sign(x) * STAND_LAMP_X,
    y: LAMP_Y,
    z,
    aim: { x, y: STAND_AIM_Y, z },
    ...STAND_BEAM,
  }));
  const aisle = bayCentres(plan).map((z) => ({
    x: 0,
    y: LAMP_Y,
    z,
    aim: { x: 0, y: 0, z },
    ...AISLE_BEAM,
  }));
  if (plan.slots > 0) return [...stands, ...aisle];
  const name = { x: 0, y: LAMP_Y, z: -plan.length + 2, aim: { x: 0, y: 2.9, z: -plan.length } };
  return [...aisle, { ...name, strength: 14, inner: 0.9, outer: 0.6 }];
}

/** Direct light from lamps, and the dim light that has bounced around the room. */
export type Light = { lamp: number; fill: number };

const FILL = 0.42;
/** How far, in metres, corners and the foot of a stand darken what is next to them. */
const CORNER_REACH = 0.4;
const STAND_REACH = 0.35;

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function lampLight(lamp: Lamp, point: Vec3, normal: Vec3): number {
  const toLamp = { x: lamp.x - point.x, y: lamp.y - point.y, z: lamp.z - point.z };
  const distance = Math.hypot(toLamp.x, toLamp.y, toLamp.z);
  if (distance < 0.01) return 0;
  const facing = (toLamp.x * normal.x + toLamp.y * normal.y + toLamp.z * normal.z) / distance;
  if (facing <= 0) return 0;
  const beam = { x: lamp.aim.x - lamp.x, y: lamp.aim.y - lamp.y, z: lamp.aim.z - lamp.z };
  const cosine =
    -(toLamp.x * beam.x + toLamp.y * beam.y + toLamp.z * beam.z) / (distance * Math.hypot(beam.x, beam.y, beam.z));
  return (lamp.strength * smoothstep(lamp.outer, lamp.inner, cosine) * facing) / (distance * distance);
}

/** From about a half right against a surface to 1 well clear of it. */
const darkening = (distance: number, reach: number) => 1 - 0.55 * Math.exp(-Math.max(0, distance) / reach);

/** Corners get less light than open wall. Only surfaces the point doesn't lie on count. */
function cornerShade(plan: HallPlan, point: Vec3, normal: Vec3): number {
  let shade = 1;
  if (normal.x === 0) shade *= darkening(HALL_WIDTH / 2 - Math.abs(point.x), CORNER_REACH);
  if (normal.y === 0) {
    shade *= darkening(point.y, CORNER_REACH) * darkening(HALL_HEIGHT - point.y, CORNER_REACH);
  }
  if (normal.z === 0) shade *= darkening(Math.min(-point.z, plan.length + point.z), CORNER_REACH);
  return shade;
}

/** Stands darken the floor around them and the wall behind them. */
function standShade(spots: { x: number; z: number }[], point: Vec3): number {
  return spots.reduce((shade, spot) => {
    const gap = Math.hypot(
      Math.max(0, Math.abs(point.x - spot.x) - BASE.depth / 2),
      Math.max(0, point.y - BASE.height),
      Math.max(0, Math.abs(point.z - spot.z) - BASE.width / 2),
    );
    return shade * darkening(gap, STAND_REACH);
  }, 1);
}

/** Returns the light falling on any point of a room's walls, floor or ceiling. It never changes, so it is baked once. */
export function hallLight(plan: HallPlan): (point: Vec3, normal: Vec3) => Light {
  const lamps = hallLamps(plan);
  const spots = standSpots(plan);
  return (point, normal) => {
    const shade = cornerShade(plan, point, normal) * standShade(spots, point);
    const lamp = lamps.reduce((sum, each) => sum + lampLight(each, point, normal), 0);
    // Contact shade dims direct light less than bounced light.
    return { lamp: lamp * Math.sqrt(shade), fill: FILL * shade };
  };
}

/** A stand's own two lamps, in its own frame: x along the wall, y up and z towards the aisle. */
const STAND_LAMPS: Lamp[] = [
  { x: 0, y: LAMP_Y, z: STAND_CENTRE_X - STAND_LAMP_X, aim: { x: 0, y: STAND_AIM_Y, z: 0 }, ...STAND_BEAM },
  { x: 0, y: LAMP_Y, z: STAND_CENTRE_X, aim: { x: 0, y: 0, z: STAND_CENTRE_X }, ...AISLE_BEAM },
];

/** The light on any point of a stand, in the stand's own frame. Every stand sits alike under its lamps, so one answer does. */
export function standLight(point: Vec3, normal: Vec3): Light {
  const lamp = STAND_LAMPS.reduce((sum, each) => sum + lampLight(each, point, normal), 0);
  const shade = darkening(point.y, STAND_REACH);
  // Bounced light comes mostly from the bright floor and walls, not from below or behind.
  return { lamp, fill: FILL * shade * (0.8 + 0.2 * Math.max(normal.y, normal.z)) };
}

/** The entrance is numbered as if the welcome hall were the room before the first. */
export const ENTRANCE = -1;

export type HallDoor = {
  /** The room the door leads out of, or `ENTRANCE`. It leads into the next one. */
  room: number;
  z: number;
  open: boolean;
};

/**
 * The doors between the rooms on show. Those of the room you are in stand open, and so does the
 * entrance while the welcome hall is drawn. The others are shut, because the rooms behind them
 * aren't drawn and an open doorway would show nothing.
 */
export function hallDoors(layout: Layout, current: number): HallDoor[] {
  const inner = layout.rooms
    .slice(0, -1)
    .filter(({ index }) => index >= current - 2 && index <= current + 1)
    .map(({ index, zTo }) => ({ room: index, z: zTo, open: index === current || index === current - 1 }));
  const first = layout.rooms[0];
  return current <= 1 && first ? [{ room: ENTRANCE, z: first.zFrom, open: true }, ...inner] : inner;
}

/** Metres a second at which the lamps come on along the hall. */
const LAMP_SPEED = 9;

/**
 * How far down the hall the lamps are lit, a frame later. Everything with a greater z is lit. The
 * lamps come on as far as the room beyond the one you are in, whose doors are opening, and stay on.
 * Unless the visitor is walking in, the room they are in is lit at once.
 */
export function advanceLamps(lit: number, layout: Layout, current: number, seconds: number, walkingIn: boolean) {
  const goal = (layout.rooms[current + 1] ?? layout.rooms[current])?.zTo ?? -Infinity;
  if (lit <= goal) return lit;
  if (!walkingIn && lit > (layout.rooms[current]?.zTo ?? -Infinity)) return goal;
  return Math.max(goal, lit - LAMP_SPEED * seconds);
}

const DOOR_SECONDS = 1.6;

/** How far open a door is, from 0 to 1, a frame later. Doors swing open, but shut at once, before the room behind goes. */
export function swingDoor(amount: number, open: boolean, seconds: number): number {
  return open ? Math.min(1, amount + seconds / DOOR_SECONDS) : 0;
}

/** Eases a door's swing, so it starts and settles gently. */
export const doorEase = (amount: number) => smoothstep(0, 1, amount);

/** Where the lamp over a stand hangs, and the spot it is aimed at. */
export function lampOver({ base }: PlacedExhibit): { from: Vec3; to: Vec3 } {
  return {
    from: { x: Math.sign(base.x) * STAND_LAMP_X, y: LAMP_Y, z: base.z },
    to: { x: base.x, y: STAND_AIM_Y, z: base.z },
  };
}
