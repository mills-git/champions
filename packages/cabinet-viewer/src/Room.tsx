import { Suspense, useMemo } from "react";
import { AdditiveBlending, CanvasTexture, Object3D, SRGBColorSpace } from "three";
import { GlbTrophy } from "./GlbTrophy";
import { gold } from "./materials";
import { PLINTH_HEIGHT, PLINTH_SIZE, SPIKE_ROOM, type Plinth } from "./spikeRoom";
import { Trophy } from "./Trophies";

const TROPHY_DISPLAY_SCALE = 1.35;

function radialTexture(inner: string, outer: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Stands in for a baked lightmap: bright where the trim washes the wall, falling off upward. */
function wallTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#0b1838");
  gradient.addColorStop(0.1, "#1c2f66");
  gradient.addColorStop(0.55, "#0f2050");
  gradient.addColorStop(1, "#16275a");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 4, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function labelTexture(title: string, note: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#060d20";
  context.fillRect(0, 0, 512, 128);
  context.strokeStyle = "#e9b949";
  context.lineWidth = 3;
  context.strokeRect(6, 6, 500, 116);
  context.textAlign = "center";
  context.fillStyle = "#e9b949";
  context.font = "600 40px Georgia, serif";
  context.fillText(title, 256, 62);
  context.fillStyle = "#c9c4b4";
  context.font = "22px system-ui, sans-serif";
  context.fillText(note, 256, 100);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function PlinthWithTrophy({
  plinth,
  glow,
  shadow,
  modelUrl,
}: {
  plinth: Plinth;
  glow: CanvasTexture;
  shadow: CanvasTexture;
  modelUrl?: string;
}) {
  const label = useMemo(() => labelTexture(plinth.label, plinth.note), [plinth]);
  const lightTarget = useMemo(() => new Object3D(), []);
  return (
    <group position={[plinth.x, 0, plinth.z]}>
      {/* Baked-style floor pools rather than realtime shadows. */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.002}>
        <planeGeometry args={[4.5, 4.5]} />
        <meshBasicMaterial map={glow} transparent blending={AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004}>
        <planeGeometry args={[1.7, 1.7]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      <mesh position-y={PLINTH_HEIGHT / 2}>
        <boxGeometry args={[PLINTH_SIZE, PLINTH_HEIGHT, PLINTH_SIZE]} />
        <meshStandardMaterial color="#0b1a3d" metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position-y={PLINTH_HEIGHT + 0.01} material={gold}>
        <boxGeometry args={[PLINTH_SIZE + 0.04, 0.02, PLINTH_SIZE + 0.04]} />
      </mesh>
      <mesh position={[0, 0.72, PLINTH_SIZE / 2 + 0.002]}>
        <planeGeometry args={[0.62, 0.155]} />
        <meshBasicMaterial map={label} toneMapped={false} />
      </mesh>
      {modelUrl ? (
        <group position-y={PLINTH_HEIGHT + 0.02}>
          <Suspense fallback={null}>
            <GlbTrophy url={modelUrl} />
          </Suspense>
        </group>
      ) : (
        <group position-y={PLINTH_HEIGHT + 0.02} scale={TROPHY_DISPLAY_SCALE}>
          <Trophy kind={plinth.kind} />
        </group>
      )}
      <primitive object={lightTarget} position={[0, PLINTH_HEIGHT, 0]} />
      <spotLight
        position={[0, SPIKE_ROOM.height - 0.1, 0.6]}
        target={lightTarget}
        angle={0.42}
        penumbra={0.7}
        intensity={22}
        distance={5}
        color="#fff1cf"
      />
    </group>
  );
}

function Wall({
  position,
  rotationY,
  length,
  lightmap,
}: {
  position: [number, number, number];
  rotationY: number;
  length: number;
  lightmap: CanvasTexture;
}) {
  const { height } = SPIKE_ROOM;
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position-y={height / 2}>
        <planeGeometry args={[length, height]} />
        <meshBasicMaterial map={lightmap} />
      </mesh>
      <mesh position={[0, 0.09, 0.02]} material={gold}>
        <boxGeometry args={[length, 0.03, 0.04]} />
      </mesh>
      <mesh position={[0, height - 0.28, 0.02]} material={gold}>
        <boxGeometry args={[length, 0.02, 0.04]} />
      </mesh>
    </group>
  );
}

export function Room({ trophyModels }: { trophyModels: Record<string, string> }) {
  const { width, depth, height, plinths } = SPIKE_ROOM;
  const glow = useMemo(() => radialTexture("rgba(120,90,40,0.55)", "rgba(0,0,0,0)"), []);
  const shadow = useMemo(() => radialTexture("rgba(2,4,12,0.85)", "rgba(2,4,12,0)"), []);
  const lightmap = useMemo(wallTexture, []);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#0c1a3e" metalness={0.3} roughness={0.42} envMapIntensity={0.35} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-y={height}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color="#0d1a40" />
      </mesh>
      <Wall position={[0, 0, -depth / 2]} rotationY={0} length={width} lightmap={lightmap} />
      <Wall position={[0, 0, depth / 2]} rotationY={Math.PI} length={width} lightmap={lightmap} />
      <Wall position={[-width / 2, 0, 0]} rotationY={Math.PI / 2} length={depth} lightmap={lightmap} />
      <Wall position={[width / 2, 0, 0]} rotationY={-Math.PI / 2} length={depth} lightmap={lightmap} />
      {(plinths as readonly Plinth[]).map((plinth) => (
        <PlinthWithTrophy
          key={plinth.kind}
          plinth={plinth}
          glow={glow}
          shadow={shadow}
          modelUrl={plinth.design ? trophyModels[plinth.design] : undefined}
        />
      ))}
    </>
  );
}
