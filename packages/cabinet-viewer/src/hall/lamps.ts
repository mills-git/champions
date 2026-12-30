import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Material } from "three";
import { advanceLamps, type Layout } from "@champions/cabinet-layout";
import type { PlayerCommands } from "../PlayerControls";

/** How far down the hall the lamps are lit: anything with a greater z is. Every material in the hall reads this. */
export type Lamps = { value: number };

/** Far past the end of any hall. */
const ALL_LIT = -1e6;
/** Metres over which light fades into the dark ahead of it. */
const FADE = "4.0";
/** What is left in a room before its lamps come on. Dim rather than black, so an open door never shows a void. */
const UNLIT = "0.35";
/** Matches the glide, so lamps, doors and camera stay together on a slow device. */
export const MAX_ARRIVAL_FRAME_SECONDS = 0.5;

/** Makes a material wait for the lamps. It darkens the finished colour, so reflections and lettering wait too. */
export function lampLit<M extends Material>(material: M, lamps: Lamps): M {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lampsLitTo = lamps;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vHallZ;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec4 hallPoint = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          hallPoint = instanceMatrix * hallPoint;
        #endif
        vHallZ = (modelMatrix * hallPoint).z;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vHallZ;\nuniform float lampsLitTo;")
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight *= mix(${UNLIT}, 1.0, smoothstep(lampsLitTo - ${FADE}, lampsLitTo, vHallZ));
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "lamp-lit";
  return material;
}

const LampsContext = createContext<Lamps>({ value: ALL_LIT });
export const LampsProvider = LampsContext.Provider;
export const useLamps = () => useContext(LampsContext);

/** The lamps for one visit. They start off only for a visitor who is about to walk in. */
export function useArrival(layout: Layout, room: number, commands: PlayerCommands): Lamps {
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const lamps = useMemo<Lamps>(() => ({ value: still ? ALL_LIT : layout.foyer.zFrom }), [layout, still]);
  useFrame((_, delta) => {
    const walkingIn = commands.glide !== null && !commands.glide.skip;
    const seconds = Math.min(delta, MAX_ARRIVAL_FRAME_SECONDS);
    lamps.value = advanceLamps(lamps.value, layout, room, seconds, walkingIn);
  });
  return lamps;
}

/** Lamp-lit copies of materials the hall shares with the homepage's trophies, which must stay as they are. */
export function useLampLitCopies(lamps: Lamps): (material: Material) => Material {
  const copies = useRef(new Map<Material, Material>());
  useEffect(() => {
    const made = copies.current;
    return () => {
      for (const copy of made.values()) copy.dispose();
      made.clear();
    };
  }, [lamps]);
  return useMemo(
    () => (material) => {
      let copy = copies.current.get(material);
      if (!copy) copies.current.set(material, (copy = lampLit(material.clone(), lamps)));
      return copy;
    },
    [lamps],
  );
}
