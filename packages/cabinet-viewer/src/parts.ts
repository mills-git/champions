import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Mesh, type BufferGeometry, type Material, type Matrix4 } from "three";
import { LIBRARY } from "./materials";

/** One geometry and material, drawn once per copy of a trophy. */
export type Part = { geometry: BufferGeometry; material: Material; matrix: Matrix4 };

export function useModelParts(url: string): Part[] {
  const { scene } = useGLTF(url, false, true);
  return useMemo(() => {
    scene.updateMatrixWorld(true);
    const parts: Part[] = [];
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const material = object.material as Material;
      parts.push({
        geometry: object.geometry,
        material: LIBRARY[material.name] ?? material,
        matrix: object.matrixWorld.clone(),
      });
    });
    return parts;
  }, [scene]);
}
