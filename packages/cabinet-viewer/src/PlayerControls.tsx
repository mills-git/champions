import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  GLIDE_SECONDS,
  glidePose,
  moveWithCollision,
  speedFor,
  STANDING,
  stepJump,
  turnTrophy,
  type InspectPose,
  type JumpState,
  type Segment,
  type Waypoint,
} from "@champions/cabinet-layout";
import type { PlayerInput } from "./input";

const MOUSE_SENSITIVITY = 0.0022;
const TOUCH_SENSITIVITY = 0.005;
const MAX_PITCH = 1.3;
const MAX_FRAME_SECONDS = 0.05;
const MAX_GLIDE_FRAME_SECONDS = 0.5;
/** Looking slightly down after a jump frames a trophy on its stand. */
const VIEWING_PITCH = -0.18;

const KEY_AXES: Record<string, { forward?: number; strafe?: number }> = {
  KeyW: { forward: 1 },
  ArrowUp: { forward: 1 },
  KeyS: { forward: -1 },
  ArrowDown: { forward: -1 },
  KeyA: { strafe: -1 },
  ArrowLeft: { strafe: -1 },
  KeyD: { strafe: 1 },
  ArrowRight: { strafe: 1 },
};

const RUN_KEYS = ["ShiftLeft", "ShiftRight"];
const JUMP_KEY = "Space";

/**
 * Set `teleport` and the next frame moves the player there. While `inspect` is set the camera
 * eases to that close-up pose and walking is paused; clear it and the camera eases back.
 * While `paused` is set, walking and looking are ignored, for when a dialog covers the view.
 * While `glide` is set the player is carried from one spot to another, until `skip` jumps it to the end.
 * While `turn` is set, dragging and the left and right arrows turn that stand's trophy.
 */
export type PlayerCommands = {
  teleport: Waypoint | null;
  inspect: InspectPose | null;
  paused: boolean;
  glide: { from: Waypoint; to: Waypoint; elapsed: number; skip: boolean } | null;
  turn: { designId: string; angle: number } | null;
};

/** Higher is snappier. */
const EASE_RATE = 7;

function easeAngle(from: number, to: number, amount: number): number {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + diff * amount;
}

type Props = {
  start: Waypoint;
  eyeHeight: number;
  radius: number;
  segments: readonly Segment[];
  input: PlayerInput;
  commands: PlayerCommands;
  onMove: (visitor: Waypoint) => void;
  /** How far through the glide is, from 0 to 1. It reports 1 once, however the glide ends. */
  onGlide?: (progress: number) => void;
  /** Only keys pressed inside this element walk. Left out, the whole window listens. */
  keyTarget?: RefObject<HTMLElement | null>;
  pointerLock?: boolean;
};

export function PlayerControls(props: Props) {
  const { start, eyeHeight, radius, segments, input, commands, onMove, onGlide, keyTarget, pointerLock = true } = props;
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  // Where presses arrive. With an `eventSource` set, the canvas itself ignores the mouse.
  const surface = useThree((state) => state.events.connected as HTMLElement | undefined) ?? canvas;
  const position = useRef({ x: start.x, z: start.z });
  const yaw = useRef(start.yaw);
  const pitch = useRef(0);
  const keys = useMemo(() => new Set<string>(), []);
  /** Where the camera is drawn, which trails the player while easing into or out of a close-up. */
  const shown = useRef<InspectPose | null>(null);
  const easing = useRef(false);
  const wasInspecting = useRef(false);
  const jump = useRef<JumpState>(STANDING);
  /** Set by a fresh Space press and used up by the next frame, so holding Space does not hop on landing. */
  const jumpQueued = useRef(false);

  useEffect(() => {
    camera.rotation.order = "YXZ";
    let dragging = false;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === JUMP_KEY) {
        // Let Space still press a focused button or type in a field.
        if (event.target instanceof HTMLElement && event.target.closest("button, input, textarea, select, a")) return;
        event.preventDefault();
        if (!event.repeat) jumpQueued.current = true;
        return;
      }
      if (!(event.code in KEY_AXES) && !RUN_KEYS.includes(event.code)) return;
      // In the close-up panel the arrows belong to the panel, which may need to scroll.
      const inPanel = event.target instanceof Element && event.target.closest("[data-inspect-panel]");
      if (inPanel && event.code.startsWith("Arrow")) return;
      event.preventDefault();
      keys.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
    const onBlur = () => keys.clear();

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      dragging = true;
      // Drag-look keeps working where pointer lock is refused.
      /** A close-up keeps the pointer free, so one Esc leaves it. */
      if (!pointerLock || commands.inspect) return;
      void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (document.pointerLockElement !== canvas && !dragging) return;
      input.lookX += event.movementX * (MOUSE_SENSITIVITY / TOUCH_SENSITIVITY);
      input.lookY += event.movementY * (MOUSE_SENSITIVITY / TOUCH_SENSITIVITY);
    };

    const element = keyTarget?.current;
    const keySource = (element ?? window) as Window;
    // A key let go after focus has moved on would never be heard, so drop them all as it leaves.
    keySource.addEventListener("keydown", onKeyDown);
    keySource.addEventListener("keyup", onKeyUp);
    element?.addEventListener("focusout", onBlur);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointermove", onPointerMove);
    surface.addEventListener("pointerdown", onPointerDown);
    return () => {
      keySource.removeEventListener("keydown", onKeyDown);
      keySource.removeEventListener("keyup", onKeyUp);
      element?.removeEventListener("focusout", onBlur);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointermove", onPointerMove);
      surface.removeEventListener("pointerdown", onPointerDown);
    };
  }, [camera, canvas, surface, input, commands, keys, keyTarget, pointerLock]);

  useFrame((_, delta) => {
    const seconds = Math.min(delta, MAX_FRAME_SECONDS);

    const inspecting = commands.inspect;
    let snap = false;
    if (commands.teleport) {
      snap = true;
      position.current = { x: commands.teleport.x, z: commands.teleport.z };
      yaw.current = commands.teleport.yaw;
      pitch.current = VIEWING_PITCH;
      commands.teleport = null;
      if (commands.glide) onGlide?.(1);
      commands.glide = null;
      jump.current = STANDING;
    }

    const glide = commands.glide;
    if (glide && !commands.paused) {
      /** Timed by the clock rather than the walking cap, so a slow device still gets in on time. */
      glide.elapsed += Math.min(delta, MAX_GLIDE_FRAME_SECONDS);
      const { waypoint, done } = glidePose(glide.from, glide.to, glide.skip ? Infinity : glide.elapsed);
      position.current = { x: waypoint.x, z: waypoint.z };
      yaw.current = waypoint.yaw;
      /** The press that skipped is spent, so Space doesn't also hop. */
      if (glide.skip) jumpQueued.current = false;
      if (done) commands.glide = null;
      onGlide?.(done ? 1 : glide.elapsed / GLIDE_SECONDS);
    }

    if (commands.turn && !commands.paused) {
      const arrows = keys.has("ArrowRight") ? 1 : keys.has("ArrowLeft") ? -1 : 0;
      commands.turn.angle = turnTrophy(commands.turn.angle, input.lookX, arrows, seconds);
    }

    const frozen = !!inspecting || commands.paused;
    const wantsJump = jumpQueued.current && !frozen;
    jumpQueued.current = false;
    jump.current = stepJump(jump.current, wantsJump, seconds);
    if (frozen) {
      input.lookX = 0;
      input.lookY = 0;
    }
    yaw.current -= input.lookX * TOUCH_SENSITIVITY;
    pitch.current -= input.lookY * TOUCH_SENSITIVITY;
    pitch.current = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch.current));
    input.lookX = 0;
    input.lookY = 0;

    let forward = frozen ? 0 : input.forward;
    let strafe = frozen ? 0 : input.strafe;
    for (const code of frozen ? [] : keys) {
      forward += KEY_AXES[code]?.forward ?? 0;
      strafe += KEY_AXES[code]?.strafe ?? 0;
    }
    const length = Math.hypot(forward, strafe);
    if (length > 1) {
      forward /= length;
      strafe /= length;
    }

    const sin = Math.sin(yaw.current);
    const cos = Math.cos(yaw.current);
    const running = !frozen && (input.run || RUN_KEYS.some((code) => keys.has(code)));
    const distance = speedFor(running) * seconds;
    position.current = moveWithCollision(
      position.current,
      {
        x: (-sin * forward + cos * strafe) * distance,
        z: (-cos * forward - sin * strafe) * distance,
      },
      radius,
      segments,
    );

    const goal: InspectPose = inspecting ?? {
      x: position.current.x,
      y: eyeHeight + jump.current.height,
      z: position.current.z,
      yaw: yaw.current,
      pitch: pitch.current,
    };
    if (!!inspecting !== wasInspecting.current) {
      wasInspecting.current = !!inspecting;
      easing.current = true;
    }
    const current = shown.current;
    if (!current || snap) {
      shown.current = { ...goal };
      easing.current = false;
    } else if (easing.current) {
      const amount = 1 - Math.exp(-EASE_RATE * seconds);
      current.x += (goal.x - current.x) * amount;
      current.y += (goal.y - current.y) * amount;
      current.z += (goal.z - current.z) * amount;
      current.yaw = easeAngle(current.yaw, goal.yaw, amount);
      current.pitch += (goal.pitch - current.pitch) * amount;
      const gap = Math.abs(current.x - goal.x) + Math.abs(current.y - goal.y) + Math.abs(current.z - goal.z);
      if (gap < 0.002) easing.current = false;
    } else {
      shown.current = { ...goal };
    }
    const view = shown.current!;
    camera.position.set(view.x, view.y, view.z);
    camera.rotation.set(view.pitch, view.yaw, 0);
    onMove({ x: position.current.x, z: position.current.z, yaw: yaw.current });
  });

  return null;
}
