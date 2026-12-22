import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import {
  describeLabels,
  findExhibit,
  inspectPoseFor,
  isAtStand,
  nearestExhibit,
  roomAt,
  standingSpot,
  visibleRooms,
  type Layout,
} from "@champions/cabinet-layout";
import { canvasLabel, isHelpKey, KEYS } from "./controls";
import { ControlsHelp } from "./ControlsHelp";
import { ControlsHint } from "./ControlsHint";
import { Exhibits } from "./Exhibits";
import { InspectCard } from "./InspectCard";
import { createPlayerInput } from "./input";
import { PlayerControls, type PlayerCommands } from "./PlayerControls";
import { RoomShells } from "./RoomShells";
import { StatsProbe } from "./StatsProbe";
import { StudioEnvironment } from "./StudioEnvironment";
import { readTier, TIER_BUDGETS } from "@champions/cabinet-layout";
import { TouchControls } from "./TouchControls";
import { TrophyList } from "./TrophyList";
import styles from "./CabinetCanvas.module.css";

const DPR_STEP = 0.25;
const EYE_HEIGHT = 1.6;
const PLAYER_RADIUS = 0.3;
/** Close enough to count as standing at a stand, which allows for the portrait step back. */
const AT_STAND = 2.2;

const HELP_SEEN_KEY = "champions.cabinet.controlsSeen";

/** Storage can be blocked (private modes, embedded frames), in which case help simply shows each visit. */
function helpSeen(): boolean {
  try {
    return window.localStorage.getItem(HELP_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberHelpSeen() {
  try {
    window.localStorage.setItem(HELP_SEEN_KEY, "1");
  } catch {
    // Nothing to do: the panel will just open again next time.
  }
}

const WALK_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

type Props = { layout: Layout; title: string; backHref: string };

export function CabinetCanvas({ layout, title, backHref }: Props) {
  const tier = useMemo(readTier, []);
  const isTouch = useMemo(() => window.matchMedia("(pointer: coarse)").matches, []);
  const showStats = useMemo(() => new URLSearchParams(window.location.search).has("stats"), []);
  const input = useMemo(createPlayerInput, []);
  const commands = useMemo<PlayerCommands>(() => ({ teleport: null, inspect: null, paused: false }), []);
  const stats = useRef<HTMLPreElement>(null);
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, TIER_BUDGETS[tier].dpr));
  const [room, setRoom] = useState(0);
  const roomRef = useRef(0);
  const [target, setTarget] = useState(-1);
  const [listOpen, setListOpen] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  // New visitors get the controls up front; after that it is a button away.
  const [helpOpen, setHelpOpen] = useState(() => !helpSeen());
  const position = useRef({ x: layout.spawn.x, z: layout.spawn.z });

  const onMove = useCallback(
    (x: number, z: number) => {
      position.current = { x, z };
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
      commands.teleport = standingSpot(layout.exhibits[wrapped]!, window.innerWidth < window.innerHeight);
      commands.inspect = null;
      setInspecting(false);
      setTarget(wrapped);
    },
    [commands, layout],
  );

  const stopInspecting = useCallback(() => {
    commands.inspect = null;
    setInspecting(false);
  }, [commands]);

  const startInspecting = useCallback(() => {
    if (layout.exhibits.length === 0) return;
    // Away from every stand, walk to the nearest one first rather than doing nothing.
    let index = target;
    const here = layout.exhibits[index];
    if (!here || !isAtStand(here, position.current.x, position.current.z, AT_STAND)) {
      index = nearestExhibit(layout, position.current.x, position.current.z);
      const near = layout.exhibits[index]!;
      if (!isAtStand(near, position.current.x, position.current.z, AT_STAND)) {
        goTo(index);
        return;
      }
    }
    commands.inspect = inspectPoseFor(layout.exhibits[index]!);
    setTarget(index);
    setInspecting(true);
  }, [commands, goTo, layout, target]);

  // A link from a profile names the trophy to start at. An unknown one starts at the entrance.
  useEffect(() => {
    const index = findExhibit(layout, new URLSearchParams(window.location.search).get("trophy"));
    if (index >= 0) goTo(index);
  }, [goTo, layout]);

  const toggleHelp = useCallback(() => setHelpOpen((open) => !open), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  // The camera stays put behind the dialog, and closing it counts as having seen the controls.
  useEffect(() => {
    commands.paused = helpOpen;
    if (!helpOpen) rememberHelpSeen();
  }, [commands, helpOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      // The dialog closes itself on Esc and traps the other keys.
      if (helpOpen) return;
      if (isHelpKey(event)) toggleHelp();
      if (event.code === KEYS.next) goTo(target + 1);
      if (event.code === KEYS.previous) goTo(target - 1);
      if (event.code === KEYS.list) setListOpen((open) => !open);
      if (event.code === KEYS.inspect) {
        if (inspecting) stopInspecting();
        else startInspecting();
      }
      if (event.code === KEYS.back && inspecting) stopInspecting();
      // Walking away leaves the close-up.
      if (inspecting && WALK_KEYS.has(event.code)) stopInspecting();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, helpOpen, inspecting, startInspecting, stopInspecting, target, toggleHelp]);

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
        aria-label={canvasLabel(title)}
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
      <ControlsHint touch={isTouch} inspecting={inspecting} />

      <div className={styles.hud}>
        <a className={styles.back} href={backHref}>
          ← {title}
        </a>
        <p className={styles.room}>{layout.rooms[room]?.title}</p>
        {layout.exhibits.length === 0 && <p className={styles.room}>No honours on record yet.</p>}
      </div>

      <div className={styles.nav}>
        {layout.exhibits.length > 0 && (
          <>
            <button type="button" aria-keyshortcuts="B" onClick={() => goTo(target - 1)}>
              Previous trophy {!isTouch && <kbd>B</kbd>}
            </button>
            <button type="button" aria-keyshortcuts="N" onClick={() => goTo(target + 1)}>
              Next trophy {!isTouch && <kbd>N</kbd>}
            </button>
            <button type="button" aria-keyshortcuts="E" onClick={inspecting ? stopInspecting : startInspecting}>
              {inspecting ? "Back" : "Look closer"} {!isTouch && <kbd>E</kbd>}
            </button>
            <button
              type="button"
              aria-keyshortcuts="L"
              aria-expanded={listOpen}
              onClick={() => setListOpen((open) => !open)}
            >
              Trophy list {!isTouch && <kbd>L</kbd>}
            </button>
          </>
        )}
        <button type="button" aria-keyshortcuts="H" aria-haspopup="dialog" onClick={toggleHelp}>
          Controls {!isTouch && <kbd>?</kbd>}
        </button>
      </div>

      <TrophyList
        layout={layout}
        current={target}
        open={listOpen}
        onSelect={(index) => {
          goTo(index);
          if (window.matchMedia("(max-width: 640px), (pointer: coarse)").matches) setListOpen(false);
        }}
        onClose={() => setListOpen(false)}
      />
      {inspecting && focused && <InspectCard exhibit={focused} onClose={stopInspecting} />}

      {helpOpen && <ControlsHelp touch={isTouch} onClose={closeHelp} />}

      <p className={styles.announce} aria-live="polite">
        {announcement}
      </p>
      {showStats && <pre ref={stats} className={styles.stats} />}
    </div>
  );
}
