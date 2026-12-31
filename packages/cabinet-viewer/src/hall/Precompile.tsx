import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/**
 * Draws the scene, but not while the graphics driver is still building its shaders, so the page stays
 * responsive meanwhile. It waits again whenever `after` changes, for new materials.
 */
export function Precompile({ after }: { after: unknown }) {
  const get = useThree((state) => state.get);
  const ready = useRef(false);

  useLayoutEffect(() => {
    let latest = true;
    const { gl, scene, camera } = get();
    ready.current = false;
    void gl.compileAsync(scene, camera).finally(() => (ready.current ||= latest));
    return () => {
      latest = false;
    };
  }, [get, after]);

  /** A priority above zero takes drawing over from react-three-fiber, after every other frame callback. */
  useFrame(({ gl, scene, camera }) => {
    if (ready.current) gl.render(scene, camera);
  }, 1);

  return null;
}
