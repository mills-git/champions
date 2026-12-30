import { MeshBasicMaterial, MeshStandardMaterial, Vector2, type Material, type Texture } from "three";
import type { HallMaterial } from "./hallGeometry";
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

type Options = { surfaces: SurfaceMaps | null; reflections: Texture | null; lightMap?: Texture };

function hallMaterial(name: Exclude<HallMaterial, "glow">, { surfaces, reflections, lightMap }: Options) {
  const { plain, tint, roughness, metalness = 0, reflection, relief = 1 } = LOOKS[name];
  const maps = surfaces && name !== "brass" ? surfaces[name] : {};
  return new MeshStandardMaterial({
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
}

/** Lamp discs. Brighter than white, so they still read as lights after tone mapping. */
const glow = new MeshBasicMaterial({ color: "#ffe2b0", toneMapped: false });

/** One room's materials. Rooms with the same plan share them. */
export function shellMaterials(options: Options & { lightMap: Texture }): Record<HallMaterial, Material> {
  return {
    walnut: hallMaterial("walnut", options),
    plaster: hallMaterial("plaster", options),
    stone: hallMaterial("stone", options),
    brass: hallMaterial("brass", options),
    glow,
  };
}

/** Stands aren't in the baked light, so they take theirs from the reflections and need more of them. */
export function standMaterials(options: Options) {
  const body = hallMaterial("walnut", options);
  const top = hallMaterial("brass", options);
  body.envMapIntensity = 0.6;
  return { body, top };
}

/** Doors move, so like the stands they are lit by the reflections alone. */
export function doorMaterials(options: Options) {
  const walnut = hallMaterial("walnut", options);
  const brass = hallMaterial("brass", options);
  walnut.envMapIntensity = 0.5;
  walnut.vertexColors = true;
  return { walnut, brass };
}

export function disposeMaterials(materials: Record<string, Material>) {
  for (const material of Object.values(materials)) if (material !== glow) material.dispose();
}
