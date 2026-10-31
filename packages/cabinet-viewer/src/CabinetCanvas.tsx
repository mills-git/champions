import { useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { createPlayerInput } from "./input";
import { PlayerControls } from "./PlayerControls";
import { Room } from "./Room";
import { spikeRoomSegments, SPIKE_ROOM } from "./spikeRoom";
import { StatsProbe } from "./StatsProbe";
import { StudioEnvironment } from "./StudioEnvironment";
import { readTier, TIER_BUDGETS } from "./tier";
import { TouchControls } from "./TouchControls";

const DPR_STEP = 0.25;

const hudStyle = {
  position: "fixed",
  top: 8,
  left: 8,
  margin: 0,
  padding: "6px 8px",
  font: "12px/1.4 ui-monospace, monospace",
  color: "#f3efe3",
  background: "rgba(5, 11, 28, 0.7)",
  pointerEvents: "none",
} as const;

export function CabinetCanvas() {
  const tier = useMemo(readTier, []);
  const isTouch = useMemo(() => window.matchMedia("(pointer: coarse)").matches, []);
  const segments = useMemo(spikeRoomSegments, []);
  const input = useMemo(createPlayerInput, []);
  const stats = useRef<HTMLPreElement>(null);
  const maxDpr = TIER_BUDGETS[tier].dpr;
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, maxDpr));

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <Canvas
        dpr={dpr}
        gl={{ antialias: tier !== "low", powerPreference: "high-performance" }}
        camera={{ fov: 70, near: 0.05, far: 40 }}
        aria-label="Walkable trophy room. Use W, A, S and D or the arrow keys to move."
      >
        <color attach="background" args={["#030714"]} />
        <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(1, value - DPR_STEP))} />
        <StudioEnvironment />
        <ambientLight intensity={0.25} color="#8ea6e8" />
        <Room />
        <PlayerControls
          start={SPIKE_ROOM.start}
          eyeHeight={SPIKE_ROOM.eyeHeight}
          radius={SPIKE_ROOM.playerRadius}
          segments={segments}
          input={input}
        />
        <StatsProbe tier={tier} output={stats} />
      </Canvas>
      {isTouch && <TouchControls input={input} />}
      <pre ref={stats} style={hudStyle} />
    </div>
  );
}
