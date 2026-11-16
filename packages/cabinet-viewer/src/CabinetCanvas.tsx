import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { describeLabels, roomAt, visibleRooms, type Layout } from "@champions/cabinet-layout";
import { Exhibits } from "./Exhibits";
import { createPlayerInput } from "./input";
import { PlayerControls, type PlayerCommands } from "./PlayerControls";
import { RoomShells } from "./RoomShells";
import { StatsProbe } from "./StatsProbe";
import { StudioEnvironment } from "./StudioEnvironment";
import { readTier, TIER_BUDGETS } from "@champions/cabinet-layout";
import { TouchControls } from "./TouchControls";
import styles from "./CabinetCanvas.module.css";

const DPR_STEP = 0.25;
const EYE_HEIGHT = 1.6;
const PLAYER_RADIUS = 0.3;
const PORTRAIT_STEP_BACK = 1.6;

type Props = { layout: Layout; title: string; backHref: string };

export function CabinetCanvas({ layout, title, backHref }: Props) {
  const tier = useMemo(readTier, []);
  const isTouch = useMemo(() => window.matchMedia("(pointer: coarse)").matches, []);
  const showStats = useMemo(() => new URLSearchParams(window.location.search).has("stats"), []);
  const input = useMemo(createPlayerInput, []);
  const commands = useMemo<PlayerCommands>(() => ({ teleport: null }), []);
  const stats = useRef<HTMLPreElement>(null);
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, TIER_BUDGETS[tier].dpr));
  const [room, setRoom] = useState(0);
  const roomRef = useRef(0);
  const [target, setTarget] = useState(-1);

  const onMove = useCallback(
    (_x: number, z: number) => {
      const next = roomAt(layout, z);
      if (next !== roomRef.current) {
        roomRef.current = next;
        setRoom(next);
      }
    },
    [layout],
  );

  const goTo = useCallback(
    (index: number) => {
      const count = layout.exhibits.length;
      if (count === 0) return;
      const wrapped = (index + count) % count;
      const { x, z, yaw } = layout.exhibits[wrapped]!.waypoint;
      // A tall, narrow screen sees less sideways, so step back to fit the whole stand in.
      const back = window.innerWidth < window.innerHeight ? PORTRAIT_STEP_BACK : 0;
      commands.teleport = { x: x + Math.sin(yaw) * back, z: z + Math.cos(yaw) * back, yaw };
      setTarget(wrapped);
    },
    [commands, layout],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.code === "KeyN") goTo(target + 1);
      if (event.code === "KeyB") goTo(target - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, target]);

  const focused = layout.exhibits[target];
  const announcement = focused
    ? `${focused.honourName}: ${focused.count} ${focused.count === 1 ? "title" : "titles"}, ${describeLabels(focused.labels)}`
    : "";

  return (
    <div className={styles.stage}>
      <Canvas
        dpr={dpr}
        gl={{ antialias: tier !== "low", powerPreference: "high-performance" }}
        camera={{ fov: 70, near: 0.05, far: 60 }}
        aria-label={`${title}'s trophy cabinet. Walk with W, A, S and D, or jump between trophies with N and B.`}
      >
        <color attach="background" args={["#030714"]} />
        <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(1, value - DPR_STEP))} />
        <StudioEnvironment />
        <ambientLight intensity={0.35} color="#8ea6e8" />
        <RoomShells layout={layout} rooms={visibleRooms(layout, room, tier).shells} />
        <Exhibits layout={layout} current={room} tier={tier} />
        <PlayerControls
          start={layout.spawn}
          eyeHeight={EYE_HEIGHT}
          radius={PLAYER_RADIUS}
          segments={layout.segments}
          input={input}
          commands={commands}
          onMove={onMove}
        />
        {showStats && <StatsProbe tier={tier} output={stats} />}
      </Canvas>

      {isTouch && <TouchControls input={input} />}

      <div className={styles.hud}>
        <a className={styles.back} href={backHref}>
          ← {title}
        </a>
        <p className={styles.room}>{layout.rooms[room]?.title}</p>
        {layout.exhibits.length === 0 && <p className={styles.room}>No honours on record yet.</p>}
      </div>

      {layout.exhibits.length > 0 && (
        <div className={styles.nav}>
          <button type="button" onClick={() => goTo(target - 1)}>
            Previous trophy
          </button>
          <button type="button" onClick={() => goTo(target + 1)}>
            Next trophy
          </button>
        </div>
      )}

      <p className={styles.announce} aria-live="polite">
        {announcement}
      </p>
      {showStats && <pre ref={stats} className={styles.stats} />}
    </div>
  );
}
