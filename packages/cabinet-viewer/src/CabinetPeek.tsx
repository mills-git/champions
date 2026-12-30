import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import {
  BASE,
  describeLabels,
  readTier,
  standingSpot,
  TIER_BUDGETS,
  type Layout,
  type PlacedExhibit,
} from "@champions/cabinet-layout";
import { usePlayerRoom } from "./CabinetScene";
import { canvasLabel, KEYS } from "./controls";
import { HallScene } from "./hall/HallScene";
import { createPlayerInput } from "./input";
import type { PlayerCommands } from "./PlayerControls";
import { StatsProbe } from "./StatsProbe";
import { TouchControls } from "./TouchControls";
import styles from "./CabinetPeek.module.css";

const DPR_STEP = 0.25;
/** A press that moves further than this many pixels was a look around, not a click. */
const CLICK_SLOP = 8;
const TARGET_HEIGHT = BASE.height + 0.9;

/** An unseen box around a stand, so clicking the trophy or its plinth opens it. */
function StandTarget({ exhibit, onPick }: { exhibit: PlacedExhibit; onPick: (designId: string) => void }) {
  const cursor = (event: ThreeEvent<PointerEvent>, value: string) => {
    if (event.nativeEvent.target instanceof HTMLElement) event.nativeEvent.target.style.cursor = value;
  };
  return (
    <mesh
      visible={false}
      position={[exhibit.base.x, TARGET_HEIGHT / 2, exhibit.base.z]}
      rotation-y={exhibit.base.yaw}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= CLICK_SLOP) onPick(exhibit.designId);
      }}
      onPointerOver={(event) => cursor(event, "pointer")}
      onPointerOut={(event) => cursor(event, "")}
    >
      <boxGeometry args={[BASE.width, TARGET_HEIGHT, BASE.depth]} />
    </mesh>
  );
}

/** The canvas is blank until it has drawn. The second frame is the first taken from the chosen stand. */
function FirstFrame({ onDrawn }: { onDrawn: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 3) onDrawn();
  });
  return null;
}

type Props = {
  layout: Layout;
  title: string;
  /** The full viewer's address, standing at a trophy when one is named. */
  fullViewerHref: (designId?: string) => string;
  /** Without it the window has no Close button. */
  onClose?: () => void;
  /** The trophy to stand at, when a list outside the window chooses it. */
  selected?: string;
  /** Told when the visitor steps to another trophy from inside the window. */
  onSelect?: (designId: string) => void;
  /** Off when the window opens by itself, so it doesn't take the keyboard unasked. */
  autoFocus?: boolean;
  /** Told once the room is on screen, so a still picture can make way for it. */
  onReady?: () => void;
};

/**
 * A window into the cabinet for the middle of a page. It only takes the keyboard while it has
 * focus and never locks the mouse, so the page around it behaves as usual.
 */
export function CabinetPeek(props: Props) {
  const { layout, title, fullViewerHref, onClose, selected, onSelect, autoFocus = true, onReady } = props;
  const tier = useMemo(readTier, []);
  const isTouch = useMemo(() => window.matchMedia("(pointer: coarse)").matches, []);
  const showStats = useMemo(() => new URLSearchParams(window.location.search).has("stats"), []);
  const input = useMemo(createPlayerInput, []);
  const commands = useMemo<PlayerCommands>(
    () => ({ teleport: null, inspect: null, paused: false, glide: null, turn: null }),
    [],
  );
  const stats = useRef<HTMLPreElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, TIER_BUDGETS[tier].dpr));
  const [visible, setVisible] = useState(true);
  const [target, setTarget] = useState(-1);
  const { room, onMove } = usePlayerRoom(layout);

  // Stop drawing once the window has scrolled away, so it doesn't compete with scrolling.
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const goTo = useCallback(
    (index: number) => {
      const count = layout.exhibits.length;
      if (count === 0 || !surface.current) return;
      const wrapped = (index + count) % count;
      const { clientWidth, clientHeight } = surface.current;
      commands.teleport = standingSpot(layout.exhibits[wrapped]!, clientWidth < clientHeight);
      setTarget(wrapped);
      return layout.exhibits[wrapped]!.designId;
    },
    [commands, layout],
  );

  const step = (index: number) => {
    const designId = goTo(index);
    if (designId) onSelect?.(designId);
  };

  // Open facing the first stand: from the entrance a narrow window shows mostly bare floor.
  useEffect(() => {
    if (autoFocus) surface.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  useEffect(() => {
    const index = layout.exhibits.findIndex((exhibit) => exhibit.designId === selected);
    goTo(Math.max(0, index));
  }, [goTo, layout, selected]);

  const open = useCallback((designId: string) => window.location.assign(fullViewerHref(designId)), [fullViewerHref]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === KEYS.back) onClose?.();
    if (event.code === KEYS.next) step(target + 1);
    if (event.code === KEYS.previous) step(target - 1);
  };

  const focused = layout.exhibits[target];

  return (
    <div ref={root} className={styles.peek} onKeyDown={onKeyDown}>
      <div ref={surface} className={styles.surface} tabIndex={0} role="application" aria-label={canvasLabel(title)}>
        <Canvas
          frameloop={visible ? "always" : "never"}
          dpr={dpr}
          gl={{ antialias: tier !== "low", powerPreference: "high-performance" }}
          camera={{ fov: 70, near: 0.05, far: 60 }}
          eventSource={surface as RefObject<HTMLElement>}
          aria-hidden
        >
          <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(1, value - DPR_STEP))} />
          <HallScene
            small
            layout={layout}
            title={title}
            room={room}
            tier={tier}
            input={input}
            commands={commands}
            onMove={onMove}
            keyTarget={root}
            pointerLock={false}
          />
          {layout.exhibits
            .filter((exhibit) => exhibit.roomIndex === room)
            .map((exhibit) => (
              <StandTarget key={exhibit.designId} exhibit={exhibit} onPick={open} />
            ))}
          {onReady && <FirstFrame onDrawn={onReady} />}
          {showStats && <StatsProbe tier={tier} output={stats} />}
        </Canvas>
        {isTouch && <TouchControls input={input} />}
        <p className={styles.hint} aria-hidden>
          {isTouch ? "Left thumb to walk, right thumb to look" : "Drag to look, W A S D to walk"}. Choose a trophy to
          open it.
        </p>
        {showStats && <pre ref={stats} className={styles.stats} />}
      </div>

      <p className={styles.caption} aria-live="polite">
        {focused
          ? `${focused.honourName}: ${focused.count} ${focused.count === 1 ? "title" : "titles"}, ${describeLabels(focused.labels)}`
          : layout.rooms[room]?.title}
      </p>

      <div className={styles.buttons}>
        <button type="button" onClick={() => step(target - 1)}>
          Previous
        </button>
        <button type="button" onClick={() => step(target + 1)}>
          Next
        </button>
        <a href={fullViewerHref(focused?.designId)}>Open full viewer</a>
        {onClose && (
          <button type="button" onClick={onClose}>
            Close
          </button>
        )}
      </div>
    </div>
  );
}
