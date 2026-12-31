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
  nearestExhibit,
  roomEntrance,
  standingSpot,
  standToInspect,
  type ExhibitWin,
  type Layout,
  type Waypoint,
} from "@champions/cabinet-layout";
import { canvasLabel, isHelpKey, KEYS, skipsIntro } from "./controls";
import { ControlsHelp } from "./ControlsHelp";
import { ControlsHint } from "./ControlsHint";
import { HallScene } from "./hall/HallScene";
import { InspectCard, TrophyArrows, type WinSlots } from "./InspectCard";
import { createPlayerInput } from "./input";
import { IntroOverlay } from "./IntroOverlay";
import { Minimap, type Follow } from "./Minimap";
import type { PlayerCommands } from "./PlayerControls";
import { usePlayerRoom } from "./playerRoom";
import { createPointerLockMemory } from "./pointerLock";
import { RoomList } from "./RoomList";
import { StatsProbe } from "./StatsProbe";
import { readFlag, writeFlag } from "./storage";
import { readTier, TIER_BUDGETS } from "@champions/cabinet-layout";
import { TouchControls } from "./TouchControls";
import { TrophyList } from "./TrophyList";
import { ShiftView } from "./ShiftView";
import styles from "./CabinetViewer.module.css";

const DPR_STEP = 0.25;
/** Close enough to count as standing at a stand, which allows for the portrait step back. */
const AT_STAND = 2.2;

const HELP_SEEN_KEY = "champions.cabinet.controlsSeen";
const MAP_OPEN_KEY = "champions.cabinet.mapOpen";

/** Keys that leave a close-up by walking away. Left and right turn the trophy instead. */
const WALK_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown"]);

/** Keys that move around the close-up panel, so pressing them there isn't walking away. */
const PANEL_KEYS = new Set(["ArrowUp", "ArrowDown"]);

/** Phones held upright need the camera to stand further back. */
const isPortrait = () => window.innerWidth < window.innerHeight;

type Props = {
  layout: Layout;
  title: string;
  backHref: string;
  /** Each stand's wins, keyed by design, for the close-up. */
  wins: Record<string, ExhibitWin[]>;
  slots: WinSlots;
};

/** The full cabinet: the trophy hall, with its controls, close-ups, lists and dialogs. */
export function CabinetViewer({ layout, title, backHref, wins, slots }: Props) {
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
  const { room, position, onMove: trackRoom } = usePlayerRoom(layout);
  const follow: Follow = useRef(null);
  const onMove = useCallback(
    (visitor: Waypoint) => {
      trackRoom(visitor);
      follow.current?.(visitor);
    },
    [trackRoom],
  );
  const [mapOpen, setMapOpen] = useState(() => readFlag(MAP_OPEN_KEY));
  const [target, setTarget] = useState(-1);
  /** Set while the trophy list is open, to where the visitor was when they opened it. */
  const [list, setList] = useState<{ here: number; start: number } | null>(null);
  const listOpen = list !== null;
  const [inspecting, setInspecting] = useState(false);
  const [roomsOpen, setRoomsOpen] = useState(false);
  /** Set after a jump to a room: N goes to the stand at this index, B to the one before. */
  const [arrival, setArrival] = useState<{ room: number; next: number } | null>(null);
  const hasRooms = layout.rooms.length > 1;
  /** Which touch hints have done their job. */
  const [hintUsed, setHintUsed] = useState({ walking: false, closeUp: false });
  // New visitors get the controls up front; after that it is a button away.
  const [helpOpen, setHelpOpen] = useState(() => !readFlag(HELP_SEEN_KEY));
  const pointerLock = useMemo(() => createPointerLockMemory(document), []);

  const stopInspecting = useCallback(() => {
    commands.inspect = null;
    commands.turn = null;
    setInspecting(false);
    pointerLock.restore();
  }, [commands, pointerLock]);

  /** Stands go round in a loop, so one past the last is the first. */
  const wrapStand = useCallback((index: number) => (index + layout.exhibits.length) % layout.exhibits.length, [layout]);

  const goTo = useCallback(
    (index: number) => {
      if (layout.exhibits.length === 0) return;
      const wrapped = wrapStand(index);
      commands.teleport = standingSpot(layout.exhibits[wrapped]!, isPortrait());
      stopInspecting();
      setTarget(wrapped);
      setArrival(null);
    },
    [commands, layout, stopInspecting, wrapStand],
  );

  /** Points the camera and the turning at one stand's front trophy. */
  const inspect = useCallback(
    (index: number) => {
      const exhibit = layout.exhibits[index]!;
      commands.inspect = inspectPoseFor(exhibit, isPortrait());
      commands.turn = { designId: exhibit.designId, angle: 0 };
      setTarget(index);
    },
    [commands, layout],
  );

  /** Next and previous: from a close-up they go straight to the other trophy's close-up. */
  const step = useCallback(
    (index: number) => {
      if (!inspecting) return goTo(index);
      const wrapped = wrapStand(index);
      // The player moves too, so leaving the close-up is at the stand on show.
      commands.teleport = standingSpot(layout.exhibits[wrapped]!, isPortrait());
      inspect(wrapped);
    },
    [commands, goTo, inspect, inspecting, layout, wrapStand],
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

  const openList = useCallback(() => {
    if (layout.exhibits.length === 0) return;
    const here = standToInspect(layout, position.current, target, AT_STAND);
    const start = here >= 0 ? here : nearestExhibit(layout, position.current.x, position.current.z);
    pointerLock.release();
    setList({ here, start });
  }, [layout, pointerLock, position, target]);

  const closeList = useCallback(() => {
    setList(null);
    // A close-up keeps the mouse free until it is left.
    if (!commands.inspect) pointerLock.restore();
  }, [commands, pointerLock]);

  const pickTrophy = useCallback(
    (index: number) => {
      goTo(index);
      setList(null);
    },
    [goTo],
  );

  const startInspecting = useCallback(() => {
    if (layout.exhibits.length === 0) return;
    // Away from every stand, walk to the nearest one first rather than doing nothing.
    const index = standToInspect(layout, position.current, target, AT_STAND);
    if (index < 0) return goTo(nearestExhibit(layout, position.current.x, position.current.z));
    inspect(index);
    /** A locked mouse makes the browser swallow the first Esc, and looking is frozen here anyway. */
    pointerLock.release();
    setArrival(null);
    setInspecting(true);
    setHintUsed({ walking: true, closeUp: false });
  }, [goTo, inspect, layout, pointerLock, target]);

  const onTouchUse = useCallback(() => {
    setHintUsed((used) => (inspecting ? { ...used, closeUp: true } : { ...used, walking: true }));
  }, [inspecting]);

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
  const toggleMap = useCallback(() => setMapOpen((open) => !open), []);

  /** First-time visitors are shown the controls once they have arrived. */
  const showHelp = helpOpen && !intro;

  // The camera stays put behind a dialog.
  useEffect(() => {
    commands.paused = showHelp || roomsOpen || listOpen;
  }, [commands, showHelp, roomsOpen, listOpen]);

  // Closing the controls dialog counts as having seen them.
  useEffect(() => {
    if (!helpOpen) writeFlag(HELP_SEEN_KEY, true);
  }, [helpOpen]);

  useEffect(() => writeFlag(MAP_OPEN_KEY, mapOpen), [mapOpen]);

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
      // The trophy list works the same way.
      if (listOpen) {
        if (event.code === KEYS.list && !event.repeat) closeList();
        return;
      }
      // Holding the key down must not flicker the dialog.
      if (isHelpKey(event) && !event.repeat) toggleHelp();
      // The dialog closes itself on Esc, and no other key reaches the room behind it.
      if (helpOpen) return;
      if (event.code === KEYS.next) step(nextStand);
      if (event.code === KEYS.previous) step(previousStand);
      if (event.code === KEYS.rooms && !event.repeat) openRooms();
      if (event.code === KEYS.list && !event.repeat) openList();
      if (event.code === KEYS.inspect && !event.repeat) {
        if (inspecting) stopInspecting();
        else startInspecting();
      }
      if (event.code === KEYS.back && inspecting) stopInspecting();
      // The map is out of sight in a close-up, so its key waits too.
      if (event.code === KEYS.map && !event.repeat && !inspecting) toggleMap();
      // Walking away leaves the close-up.
      const inPanel = event.target instanceof Element && event.target.closest("[data-inspect-panel]");
      if (inspecting && WALK_KEYS.has(event.code) && !(inPanel && PANEL_KEYS.has(event.code))) stopInspecting();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    closeList,
    closeRooms,
    helpOpen,
    inspecting,
    intro,
    listOpen,
    nextStand,
    openList,
    openRooms,
    previousStand,
    roomsOpen,
    skipIntro,
    startInspecting,
    step,
    stopInspecting,
    toggleHelp,
    toggleMap,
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
        <HallScene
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

      {isTouch && <TouchControls input={input} lookOnly={inspecting} onUse={onTouchUse} />}
      {!intro && !(isTouch && (inspecting ? hintUsed.closeUp : hintUsed.walking)) && (
        <ControlsHint touch={isTouch} inspecting={inspecting} />
      )}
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

      {!intro && !inspecting && (
        <Minimap
          layout={layout}
          open={mapOpen}
          touch={isTouch}
          onToggle={toggleMap}
          position={position}
          follow={follow}
        />
      )}

      {!intro && (
        <>
          <div className={styles.nav}>
            {layout.exhibits.length > 0 && (
              <>
                <button type="button" aria-keyshortcuts="B" onClick={() => step(previousStand)}>
                  Previous trophy {!isTouch && <kbd>B</kbd>}
                </button>
                <button type="button" aria-keyshortcuts="N" onClick={() => step(nextStand)}>
                  Next trophy {!isTouch && <kbd>N</kbd>}
                </button>
                <button type="button" aria-keyshortcuts="E" onClick={inspecting ? stopInspecting : startInspecting}>
                  {inspecting ? "Back" : "Look closer"} {!isTouch && <kbd>E</kbd>}
                </button>
                <button type="button" aria-keyshortcuts="T" aria-haspopup="dialog" onClick={openList}>
                  Trophy list {!isTouch && <kbd>T</kbd>}
                </button>
              </>
            )}
            <button type="button" aria-keyshortcuts="H" aria-haspopup="dialog" onClick={toggleHelp}>
              Controls {!isTouch && <kbd>?</kbd>}
            </button>
          </div>
        </>
      )}
      {inspecting && layout.exhibits.length > 1 && (
        <TrophyArrows onPrevious={() => step(previousStand)} onNext={() => step(nextStand)} />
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
      {list && (
        <TrophyList
          layout={layout}
          here={list.here}
          start={list.start}
          renderPicture={slots.renderPicture}
          onSelect={pickTrophy}
          onClose={closeList}
        />
      )}
      {showHelp && <ControlsHelp touch={isTouch} onClose={closeHelp} />}

      <p className={intro ? `${styles.announce} ${styles.unseen}` : styles.announce} aria-live="polite">
        {announcement}
      </p>
      {showStats && <pre ref={stats} className={styles.stats} />}
    </div>
  );
}
