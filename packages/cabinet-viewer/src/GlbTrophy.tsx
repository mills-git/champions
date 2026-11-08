import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Mesh, type Material } from "three";
import { enamel, gold, silver } from "./materials";

const LIBRARY: Record<string, Material> = { gold, silver, enamel };

/** Swaps file materials for the shared library, which is what keeps every source one family. */
export function GlbTrophy({ url }: { url: string }) {
  const { scene } = useGLTF(url, false, true);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((object) => {
      if (object instanceof Mesh) {
        const shared = LIBRARY[(object.material as Material).name];
        if (shared) object.material = shared;
      }
    });
    return clone;
  }, [scene]);
  return <primitive object={model} />;
}
