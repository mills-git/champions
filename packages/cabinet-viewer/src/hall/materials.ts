import { DataTexture, MeshBasicMaterial, MeshStandardMaterial, Vector2, type Material, type Texture } from "three";
import type { HallMaterial } from "./hallGeometry";
import type { StandMaterial } from "./standGeometry";
import { lampLit, type Lamps } from "./lamps";
import type { SurfaceMaps } from "./surfaces";

/** How strongly the baked light shows. It was worked out in arbitrary units, so this is set by eye. */
const LIGHT = 2.6;

type Look = {
  /** The colour before the photographs arrive, and the tint laid over them once they have. */
  plain: string;
  tint: string;
  roughness: number;
  metalness?: number;
  /** How much of the room's reflections it picks up. */
  reflection: number;
  relief?: number;
};

const LOOKS: Record<Exclude<HallMaterial, "glow">, Look> = {
  walnut: { plain: "#3f2a1c", tint: "#a08a78", roughness: 0.75, reflection: 0.35, relief: 0.7 },
  plaster: { plain: "#3a5f4e", tint: "#3a5f4e", roughness: 0.92, reflection: 0.16, relief: 0.35 },
  stone: { plain: "#2e2f33", tint: "#3d454f", roughness: 0.42, reflection: 0.55, relief: 0.5 },
  brass: { plain: "#b98a45", tint: "#b98a45", roughness: 0.32, metalness: 1, reflection: 0.9 },
};

type Options = { surfaces: SurfaceMaps | null; reflections: Texture | null; lamps: Lamps; lightMap?: Texture };

function hallMaterial(name: Exclude<HallMaterial, "glow">, { surfaces, reflections, lamps, lightMap }: Options) {
  const { plain, tint, roughness, metalness = 0, reflection, relief = 1 } = LOOKS[name];
  const maps = surfaces && name !== "brass" ? surfaces[name] : {};
  const material = new MeshStandardMaterial({
    ...maps,
    ...(lightMap && { lightMap, lightMapIntensity: LIGHT }),
    color: surfaces ? tint : plain,
    // A roughness map multiplies this, and the photographs are already rough.
    roughness,
    metalness,
    envMap: reflections,
    envMapIntensity: reflection,
    normalScale: new Vector2(relief, relief),
    vertexColors: lightMap !== undefined,
  });
  return lampLit(material, lamps);
}

/** One room's materials. Each room has its own, because each has its own light map. */
export function shellMaterials(options: Options & { lightMap: Texture }): Record<HallMaterial, Material> {
  return {
    walnut: hallMaterial("walnut", options),
    plaster: hallMaterial("plaster", options),
    stone: hallMaterial("stone", options),
    brass: hallMaterial("brass", options),
    // Brighter than the rest, so lamps still read as lights after tone mapping.
    glow: lampLit(new MeshBasicMaterial({ color: "#ffe2b0", toneMapped: false }), options.lamps),
  };
}

/** Plain white, so what lights a stand is the light in its vertex colours. */
const evenLight = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
evenLight.needsUpdate = true;

/** Darker, cooler and glossier than the floor, so gold and silver stand out against it. */
const STAND_STONE = { tint: "#56627c", roughness: 0.3, reflection: 0.5 };

/** The stands carry their light in their vertex colours, worked out by `buildStand`. */
export function standMaterials(options: Options): Record<StandMaterial, MeshStandardMaterial> {
  const lit = { ...options, lightMap: evenLight };
  const stone = hallMaterial("stone", lit);
  stone.color.set(STAND_STONE.tint);
  stone.roughness = STAND_STONE.roughness;
  stone.envMapIntensity = STAND_STONE.reflection;
  return { walnut: hallMaterial("walnut", lit), stone, brass: hallMaterial("brass", lit) };
}

/** Engraved plates. Mostly matt, so a reflection never hides the words. */
export function plaqueMaterial(map: Texture, reflections: Texture | null, lamps: Lamps) {
  const material = new MeshStandardMaterial({
    map,
    lightMap: evenLight,
    lightMapIntensity: 2.1,
    roughness: 0.45,
    metalness: 0.25,
    envMap: reflections,
    envMapIntensity: 0.6,
  });
  return lampLit(material, lamps);
}

/** Lettering and signs on the walls. */
export function signMaterial(map: Texture, lamps: Lamps) {
  return lampLit(new MeshBasicMaterial({ map, transparent: true, toneMapped: false }), lamps);
}

/** Doors move, so they are lit by the reflections alone. */
export function doorMaterials(options: Options) {
  const walnut = hallMaterial("walnut", options);
  const brass = hallMaterial("brass", options);
  walnut.envMapIntensity = 0.5;
  walnut.vertexColors = true;
  return { walnut, brass };
}

export function disposeMaterials(materials: Record<string, Material>) {
  for (const material of Object.values(materials)) material.dispose();
}
