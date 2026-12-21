import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import { HERO_CAMERA, HERO_LINEUP, HERO_PLINTH_RADIUS, type Transform } from "@champions/cabinet-layout";
import { InstancedParts } from "./InstancedParts";
import { useModelParts } from "./parts";
import { standInParts } from "./standIns";
import { StudioEnvironment } from "./StudioEnvironment";

const SPIN_SPEED = 0.22;
const ORIGIN: Transform[] = [{ x: 0, y: 0, z: 0, yaw: 0, scale: 1 }];

function Model({ url, onLoaded }: { url: string; onLoaded: () => void }) {
  const parts = useModelParts(url);
  useEffect(onLoaded, [onLoaded]);
  return <InstancedParts parts={parts} transforms={ORIGIN} />;
}

/** Steps the camera back on narrow screens, so no trophy is cut off at the sides. */
function FitCamera() {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);
  useEffect(() => {
    const { fov, distance: closest, height: lift, target, fitWidth } = HERO_CAMERA;
    const aspect = width / Math.max(height, 1);
    const visiblePerUnit = 2 * Math.tan((fov * Math.PI) / 360) * aspect;
    const distance = Math.max(closest, fitWidth / visiblePerUnit);
    camera.position.set(0, lift * (distance / closest), distance);
    camera.lookAt(target.x, target.y, target.z);
  }, [camera, width, height]);
  return null;
}

function Turning({ phase, still, children }: { phase: number; still: boolean; children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!still && group.current) group.current.rotation.y += delta * SPIN_SPEED;
  });
  return (
    <group ref={group} rotation-y={phase}>
      {children}
    </group>
  );
}

/**
 * The homepage's cinematic trophies. The canvas is transparent, so the page's own background
 * shows through, and visitors who prefer reduced motion see them standing still. `onReady` fires
 * once every real model has loaded, so the page can swap its still image for this.
 */
export function HeroTrophies({ onReady }: { onReady?: () => void }) {
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  // Stop drawing once the hero has scrolled away, so the render loop doesn't compete with scrolling.
  const box = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!box.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const [models, setModels] = useState<Record<string, string>>({});
  const loaded = useRef(new Set<string>());
  const markLoaded = useMemo(
    () =>
      Object.fromEntries(
        HERO_LINEUP.map(({ design }) => [
          design,
          () => {
            loaded.current.add(design);
            if (loaded.current.size === HERO_LINEUP.length) onReady?.();
          },
        ]),
      ),
    [onReady],
  );

  useEffect(() => {
    // Code-built stand-ins show if the pipeline hasn't been run.
    fetch("/trophies/index.json")
      .then((response) => (response.ok ? response.json() : {}))
      .then((index: Record<string, string>) => setModels(index))
      .catch(() => {});
  }, []);

  return (
    <div ref={box} style={{ width: "100%", height: "100%" }}>
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        camera={{ fov: HERO_CAMERA.fov, near: 0.1, far: 30, position: [0, HERO_CAMERA.height, HERO_CAMERA.distance] }}
        aria-hidden
      >
        <FitCamera />
        <StudioEnvironment />
        <ambientLight intensity={0.35} color="#8ea6e8" />
        {HERO_LINEUP.map(({ design, x, scale, phase }) => {
          const standIn = <InstancedParts parts={standInParts("cup", 0)} transforms={ORIGIN} />;
          const key = models[design];
          return (
            <group key={design} position-x={x} scale={scale}>
              <Turning phase={phase} still={still}>
                {key ? (
                  <Suspense fallback={standIn}>
                    <Model url={`/${key}`} onLoaded={markLoaded[design]!} />
                  </Suspense>
                ) : (
                  standIn
                )}
              </Turning>
              <mesh position-y={-0.01} rotation-x={-Math.PI / 2}>
                <circleGeometry args={[HERO_PLINTH_RADIUS, 48]} />
                <meshStandardMaterial color="#050c1f" metalness={0.2} roughness={0.6} />
              </mesh>
            </group>
          );
        })}
      </Canvas>
    </div>
  );
}
