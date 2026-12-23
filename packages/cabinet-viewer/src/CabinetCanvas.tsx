import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import {
  cabinetSummary,
  describeLabels,
  describeSummary,
  findExhibit,
  firstExhibitIn,
  inspectPoseFor,
  isAtStand,
  nearestExhibit,
  roomEntrance,
  standingSpot,
  type ExhibitWin,
  type Layout,
} from "@champions/cabinet-layout";
import { CabinetScene, usePlayerRoom } from "./CabinetScene";
import { canvasLabel, isHelpKey, KEYS, skipsIntro } from "./controls";
import { ControlsHelp } from "./ControlsHelp";
import { ControlsHint } from "./ControlsHint";
import { InspectCard, type WinSlots } from "./InspectCard";
import { createPlayerInput } from "./input";
import { IntroOverlay } from "./IntroOverlay";
import type { PlayerCommands } from "./PlayerControls";
import { createPointerLockMemory } from "./pointerLock";
import { RoomList } from "./RoomList";
import { StatsProbe } from "./StatsProbe";
import { readTier, TIER_BUDGETS } from "@champions/cabinet-layout";
import { TouchControls } from "./TouchControls";
import { TrophyList } from "./TrophyList";
import { ShiftView } from "./ShiftView";
import styles from "./CabinetCanvas.module.css";

const DPR_STEP = 0.25;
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

/** Keys that leave a close-up by walking away. Left and right turn the trophy instead. */
const WALK_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown"]);

/** Keys that move around the close-up panel, so pressing them there isn't walking away. */
const PANEL_KEYS = new Set(["ArrowUp", "ArrowDown"]);

type Props = {
  layout: Layout;
  title: string;
  backHref: string;
  /** Each stand's wins, keyed by design, for the close-up. */
  wins: Record<string, ExhibitWin[]>;
  slots: WinSlots;
};

export function CabinetCanvas({ layout, title, backHref, wins, slots }: Props) {
  const tier = useMemo(readTier, []);
  const isTouch = useMemo(() => window.matchMedia("(pointer: coarse)").matches, []);
  const showStats = useMemo(() => new URLSearchParams(window.location.search).has("stats"), []);
  const input = useMemo(createPlayerInput, []);
  const commands = useMemo<PlayerCommands>(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    /** A link to a trophy goes straight there. Decided now so the intro never flashes up first. */
    const linked = findExhibit(layout, new URLSearchParams(window.location.search).get("trophy")) >= 0;
    const glide = still || linked ? null : { from: layout.foyer.start, to: layout.spawn, elapsed: 0, skip: false };
    return { teleport: null, inspect: null, paused: false, glide, turn: null };
  }, [layout]);
  const [hasIntro] = useState(() => commands.glide !== null);
  const [intro, setIntro] = useState(hasIntro);
  const progress = useRef<HTMLSpanElement>(null);
  const stats = useRef<HTMLPreElement>(null);
  const shift = useRef({ x: 0, y: 0 });
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, TIER_BUDGETS[tier].dpr));
  const { room, position, onMove } = usePlayerRoom(layout);
  const [target, setTarget] = useState(-1);
  const [listOpen, setListOpen] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  /** Set after a jump to a room: N goes to the stand at this index, B to the one before. */
  const [arrival, setArrival] = useState<{ room: number; next: number } | null>(null);
  const hasRooms = layout.rooms.length > 1;
  // New visitors get the controls up front; after that it is a button away.
  const [helpOpen, setHelpOpen] = useState(() => !helpSeen());
  const pointerLock = useMemo(() => createPointerLockMemory(document), []);

  const stopInspecting = useCallback(() => {
    commands.inspect = null;
    commands.turn = null;
    setInspecting(false);
    pointerLock.restore();
  }, [commands, pointerLock]);

  const goTo = useCallback(
    (index: number) => {
      const count = layout.exhibits.length;
      if (count === 0) return;
      const wrapped = (index + count) % count;
      commands.teleport = standingSpot(layout.exhibits[wrapped]!, window.innerWidth < window.innerHeight);
      stopInspecting();
      setTarget(wrapped);
      setArrival(null);
    },
    [commands, layout, stopInspecting],
  );

  const openRooms = useCallback(() => {
    if (!hasRooms) return;
    pointerLock.release();
    setRoomsOpen(true);
  }, [hasRooms, pointerLock]);

  const closeRooms = useCallback(() => {
    setRoomsOpen(false);
    // A close-up keeps the mouse free until it is left.
    if (!commands.inspect) pointerLock.restore();
  }, [commands, pointerLock]);

  const goToRoom = useCallback(
    (index: number) => {
      commands.teleport = roomEntrance(layout, index);
      stopInspecting();
      setRoomsOpen(false);
      setTarget(-1);
      setArrival({ room: index, next: firstExhibitIn(layout, index) });
    },
    [commands, layout, stopInspecting],
  );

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
    commands.inspect = inspectPoseFor(layout.exhibits[index]!, window.innerWidth < window.innerHeight);
    commands.turn = { designId: layout.exhibits[index]!.designId, angle: 0 };
    /** A locked mouse makes the browser swallow the first Esc, and looking is frozen here anyway. */
    pointerLock.release();
    setTarget(index);
    setArrival(null);
    setListOpen(false);
    setInspecting(true);
  }, [commands, goTo, layout, pointerLock, target]);

  // A link from a profile names the trophy to start at. An unknown one starts at the entrance.
  useEffect(() => {
    const index = findExhibit(layout, new URLSearchParams(window.location.search).get("trophy"));
    if (index >= 0) goTo(index);
  }, [goTo, layout]);

  const skipIntro = useCallback(() => {
    if (commands.glide) commands.glide.skip = true;
  }, [commands]);

  const onGlide = useCallback((done: number) => {
    if (progress.current) progress.current.style.transform = `scaleX(${Math.min(done, 1)})`;
    if (done >= 1) setIntro(false);
  }, []);

  const toggleHelp = useCallback(() => setHelpOpen((open) => !open), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  /** First-time visitors are shown the controls once they have arrived. */
  const showHelp = helpOpen && !intro;

  // The camera stays put behind a dialog.
  useEffect(() => {
    commands.paused = showHelp || roomsOpen;
  }, [commands, showHelp, roomsOpen]);

  // Closing the controls dialog counts as having seen them.
  useEffect(() => {
    if (!helpOpen) rememberHelpSeen();
  }, [helpOpen]);

  const nextStand = arrival ? arrival.next : target + 1;
  const previousStand = arrival ? arrival.next - 1 : target - 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      // During the intro a press only skips it, apart from walk keys, which carry on walking.
      if (intro) {
        const followingLink = event.code === "Enter" && event.target instanceof HTMLAnchorElement;
        if (skipsIntro(event) && !followingLink) skipIntro();
        return;
      }
      // The room list closes itself on Esc. Its own key closes it too, and nothing else gets through.
      if (roomsOpen) {
        if (event.code === KEYS.rooms && !event.repeat) closeRooms();
        return;
      }
      // Holding the key down must not flicker the dialog.
      if (isHelpKey(event) && !event.repeat) toggleHelp();
      // The dialog closes itself on Esc, and no other key reaches the room behind it.
      if (helpOpen) return;
      if (event.code === KEYS.next) goTo(nextStand);
      if (event.code === KEYS.previous) goTo(previousStand);
      if (event.code === KEYS.rooms && !event.repeat) openRooms();
      if (event.code === KEYS.list) {
        // The list and the close-up panel share the right of the screen.
        if (inspecting) stopInspecting();
        setListOpen((open) => !open);
      }
      if (event.code === KEYS.inspect && !event.repeat) {
        if (inspecting) stopInspecting();
        else startInspecting();
      }
      if (event.code === KEYS.back && inspecting) stopInspecting();
      // Walking away leaves the close-up.
      const inPanel = event.target instanceof Element && event.target.closest("[data-inspect-panel]");
      if (inspecting && WALK_KEYS.has(event.code) && !(inPanel && PANEL_KEYS.has(event.code))) stopInspecting();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    closeRooms,
    goTo,
    helpOpen,
    inspecting,
    intro,
    nextStand,
    openRooms,
    previousStand,
    roomsOpen,
    skipIntro,
    startInspecting,
    stopInspecting,
    toggleHelp,
  ]);

  const focused = layout.exhibits[target];
  const announcement = focused
    ? `${focused.honourName}: ${focused.count} ${focused.count === 1 ? "title" : "titles"}, ${describeLabels(focused.labels)}`
    : arrival
      ? (layout.rooms[arrival.room]?.title ?? "")
      : `Welcome to the ${title} cabinet: ${describeSummary(cabinetSummary(layout))}`;

  return (
    <div className={inspecting ? `${styles.stage} ${styles.closeUp}` : styles.stage}>
      <Canvas
        dpr={dpr}
        gl={{ antialias: tier !== "low", powerPreference: "high-performance" }}
        camera={{ fov: 70, near: 0.05, far: 60 }}
        aria-label={canvasLabel(title)}
      >
        <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(1, value - DPR_STEP))} />
        <CabinetScene
          layout={layout}
          title={title}
          start={layout.foyer.start}
          room={room}
          tier={tier}
          input={input}
          commands={commands}
          onMove={onMove}
          onGlide={onGlide}
        />
        <ShiftView target={shift} />
        {showStats && <StatsProbe tier={tier} output={stats} />}
      </Canvas>

      {isTouch && <TouchControls input={input} lookOnly={inspecting} />}
      {!intro && <ControlsHint touch={isTouch} inspecting={inspecting} />}
      {hasIntro && <IntroOverlay touch={isTouch} done={!intro} progress={progress} onSkip={skipIntro} />}

      <div className={styles.hud}>
        <a className={styles.back} href={backHref}>
          ← {title}
        </a>
        {!intro && (
          <>
            {hasRooms ? (
              <button
                type="button"
                className={`${styles.room} ${styles.roomButton}`}
                aria-keyshortcuts="R"
                aria-haspopup="dialog"
                onClick={openRooms}
              >
                {layout.rooms[room]?.title} {!isTouch && <kbd>R</kbd>}
              </button>
            ) : (
              <p className={styles.room}>{layout.rooms[room]?.title}</p>
            )}
            {layout.exhibits.length === 0 && <p className={styles.room}>No honours on record yet.</p>}
          </>
        )}
      </div>

      {!intro && (
        <>
          <div className={styles.nav}>
            {layout.exhibits.length > 0 && (
              <>
                <button type="button" aria-keyshortcuts="B" onClick={() => goTo(previousStand)}>
                  Previous trophy {!isTouch && <kbd>B</kbd>}
                </button>
                <button type="button" aria-keyshortcuts="N" onClick={() => goTo(nextStand)}>
                  Next trophy {!isTouch && <kbd>N</kbd>}
                </button>
                <button type="button" aria-keyshortcuts="E" onClick={inspecting ? stopInspecting : startInspecting}>
                  {inspecting ? "Back" : "Look closer"} {!isTouch && <kbd>E</kbd>}
                </button>
                <button
                  type="button"
                  aria-keyshortcuts="L"
                  aria-expanded={listOpen}
                  onClick={() => {
                    if (inspecting) stopInspecting();
                    setListOpen((open) => !open);
                  }}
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
              // The list is still in use, so the cursor stays.
              pointerLock.forget();
              goTo(index);
              if (window.matchMedia("(max-width: 640px), (pointer: coarse)").matches) setListOpen(false);
            }}
            onClose={() => setListOpen(false)}
          />
        </>
      )}
      {inspecting && focused && (
        <InspectCard
          key={focused.designId}
          exhibit={focused}
          wins={wins[focused.designId] ?? []}
          slots={slots}
          touch={isTouch}
          shift={shift}
          onClose={stopInspecting}
        />
      )}

      {roomsOpen && <RoomList layout={layout} current={room} onSelect={goToRoom} onClose={closeRooms} />}
      {showHelp && <ControlsHelp touch={isTouch} onClose={closeHelp} />}

      <p className={intro ? `${styles.announce} ${styles.unseen}` : styles.announce} aria-live="polite">
        {announcement}
      </p>
      {showStats && <pre ref={stats} className={styles.stats} />}
    </div>
  );
}
