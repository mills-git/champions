import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat } from "three";
import {
  HALL_HEIGHT,
  hallLight,
  HALL_WIDTH,
  type HallPlan,
  type Light,
  type Tier,
  type Vec3,
} from "@champions/cabinet-layout";

/** The six sides of a room. Each has its own tile in the room's lightmap, two across and three down. */
export const SURFACES = ["left", "right", "near", "far", "floor", "ceiling"] as const;
export type Surface = (typeof SURFACES)[number];

const NORMALS: Record<Surface, Vec3> = {
  left: { x: 1, y: 0, z: 0 },
  right: { x: -1, y: 0, z: 0 },
  near: { x: 0, y: 0, z: -1 },
  far: { x: 0, y: 0, z: 1 },
  floor: { x: 0, y: 1, z: 0 },
  ceiling: { x: 0, y: -1, z: 0 },
};

/** Warm light from the lamps, and a slightly redder glow once it has bounced off wood and stone. */
const LAMP_COLOUR = [1, 0.87, 0.68] as const;
const FILL_COLOUR = [1, 0.86, 0.7] as const;

const TILE_SIZE: Record<Tier, number> = { low: 48, mid: 64, desktop: 112 };
/** Keeps texture filtering from bleeding one tile into the next, at every tile size above. */
const TILE_MARGIN = 0.02;

const isSide = (surface: Surface) => surface === "left" || surface === "right";
const isFlat = (surface: Surface) => surface === "floor" || surface === "ceiling";

/** How far across and up its tile a point is, both from 0 to 1. */
function toTile(surface: Surface, { x, y, z }: Vec3, plan: HallPlan): [number, number] {
  const across = isSide(surface) ? -z / plan.length : x / HALL_WIDTH + 0.5;
  return [across, isFlat(surface) ? -z / plan.length : y / HALL_HEIGHT];
}

function fromTile(surface: Surface, across: number, up: number, plan: HallPlan): Vec3 {
  if (isSide(surface)) {
    return { x: (surface === "left" ? -0.5 : 0.5) * HALL_WIDTH, y: up * HALL_HEIGHT, z: -across * plan.length };
  }
  const x = (across - 0.5) * HALL_WIDTH;
  if (isFlat(surface)) return { x, y: surface === "floor" ? 0 : HALL_HEIGHT, z: -up * plan.length };
  return { x, y: up * HALL_HEIGHT, z: surface === "near" ? 0 : -plan.length };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** Where a point of the room finds its light. Mouldings use the light of the wall they are on. */
export function lightmapUv(surface: Surface, point: Vec3, plan: HallPlan): [number, number] {
  const index = SURFACES.indexOf(surface);
  const [across, up] = toTile(surface, point, plan).map((v) => TILE_MARGIN + clamp01(v) * (1 - 2 * TILE_MARGIN));
  return [((index % 2) + across!) / 2, (Math.floor(index / 2) + up!) / 3];
}

/** The colour of some light, as red, green and blue that can go above 1. */
export function lightColour({ lamp, fill }: Light): [number, number, number] {
  const [r, g, b] = [0, 1, 2].map((i) => lamp * LAMP_COLOUR[i]! + fill * FILL_COLOUR[i]!);
  return [r!, g!, b!];
}

/** Works out the light on every side of a room, as red, green, blue and alpha for each texel. */
export function bakeLight(plan: HallPlan, size: number): Float32Array {
  const light = hallLight(plan);
  const texels = new Float32Array(size * 2 * size * 3 * 4);
  SURFACES.forEach((surface, index) => {
    for (let row = 0; row < size; row++) {
      for (let column = 0; column < size; column++) {
        const [across, up] = [column, row].map((i) =>
          clamp01(((i + 0.5) / size - TILE_MARGIN) / (1 - 2 * TILE_MARGIN)),
        );
        const colour = lightColour(light(fromTile(surface, across!, up!, plan), NORMALS[surface]));
        const at = ((Math.floor(index / 2) * size + row) * size * 2 + (index % 2) * size + column) * 4;
        texels.set(colour, at);
        texels[at + 3] = 1;
      }
    }
  });
  return texels;
}

export function lightmapTexture(plan: HallPlan, tier: Tier): DataTexture {
  const size = TILE_SIZE[tier];
  const halves = Uint16Array.from(bakeLight(plan, size), DataUtils.toHalfFloat);
  const texture = new DataTexture(halves, size * 2, size * 3, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  /** The mesh's second set of texture coordinates, since the first places the wood and stone. */
  texture.channel = 1;
  texture.needsUpdate = true;
  return texture;
}
