import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, PCFShadowMap, type SpotLight } from "three";
import { lampOver, nearestExhibit, type Layout } from "@champions/cabinet-layout";
import { useLamps } from "./lamps";

const INTENSITY = 120;
/** Metres to one side of the lamp, so shadows fall across the stand rather than hiding behind the trophies. */
const ASIDE = 1.5;
/** Higher is snappier. It fades out at one stand before it comes up at the next. */
const FADE_RATE = 9;

/**
 * The one live light: the lamp over the nearest stand, which casts real shadows of its trophies. It
 * is always in the scene, only dimmed, because adding a light makes every material start again.
 */
export function HallSpotlight({ layout }: { layout: Layout }) {
  const light = useRef<SpotLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const lamps = useLamps();
  const lit = useRef(-1);

  useFrame(({ camera, gl }, delta) => {
    // The canvas switches shadows off again whenever it is resized.
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    if (!light.current) return;
    const nearest = nearestExhibit(layout, camera.position.x, camera.position.z);
    const stand = layout.exhibits[nearest];
    if (!stand) return;
    if (nearest !== lit.current && light.current.intensity < 0.5) {
      const { from, to } = lampOver(stand);
      light.current.position.set(from.x, from.y, from.z + ASIDE);
      target.position.set(to.x, to.y, to.z);
      lit.current = nearest;
    }
    const goal = nearest === lit.current && lamps.value <= stand.base.z ? INTENSITY : 0;
    light.current.intensity += (goal - light.current.intensity) * (1 - Math.exp(-FADE_RATE * Math.min(delta, 0.05)));
  });

  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={light}
        target={target}
        color="#ffdfae"
        intensity={0}
        angle={0.46}
        penumbra={0.9}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={0.5}
        shadow-camera-far={7}
        shadow-bias={-0.0004}
        shadow-normalBias={0.012}
        shadow-radius={5}
      />
    </>
  );
}
