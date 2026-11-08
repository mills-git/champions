import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { moveWithCollision, type Segment, type Waypoint } from "@champions/cabinet-layout";
import type { PlayerInput } from "./input";

const WALK_SPEED = 2.4;
const MOUSE_SENSITIVITY = 0.0022;
const TOUCH_SENSITIVITY = 0.005;
const MAX_PITCH = 1.3;
const MAX_FRAME_SECONDS = 0.05;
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

/** Set `teleport` and the next frame moves the player there. */
export type PlayerCommands = { teleport: Waypoint | null };

type Props = {
  start: Waypoint;
  eyeHeight: number;
  radius: number;
  segments: readonly Segment[];
  input: PlayerInput;
  commands: PlayerCommands;
  onMove: (x: number, z: number) => void;
};

export function PlayerControls({ start, eyeHeight, radius, segments, input, commands, onMove }: Props) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const position = useRef({ x: start.x, z: start.z });
  const yaw = useRef(start.yaw);
  const pitch = useRef(0);
  const keys = useMemo(() => new Set<string>(), []);

  useEffect(() => {
    camera.rotation.order = "YXZ";
    let dragging = false;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.code in KEY_AXES)) return;
      event.preventDefault();
      keys.add(event.code);
    };
    const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
    const onBlur = () => keys.clear();

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      dragging = true;
      // Drag-look keeps working where pointer lock is refused.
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

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
    };
  }, [camera, canvas, input, keys]);

  useFrame((_, delta) => {
    const seconds = Math.min(delta, MAX_FRAME_SECONDS);

    if (commands.teleport) {
      position.current = { x: commands.teleport.x, z: commands.teleport.z };
      yaw.current = commands.teleport.yaw;
      pitch.current = VIEWING_PITCH;
      commands.teleport = null;
    }

    yaw.current -= input.lookX * TOUCH_SENSITIVITY;
    pitch.current -= input.lookY * TOUCH_SENSITIVITY;
    pitch.current = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch.current));
    input.lookX = 0;
    input.lookY = 0;

    let forward = input.forward;
    let strafe = input.strafe;
    for (const code of keys) {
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
    const distance = WALK_SPEED * seconds;
    position.current = moveWithCollision(
      position.current,
      {
        x: (-sin * forward + cos * strafe) * distance,
        z: (-cos * forward - sin * strafe) * distance,
      },
      radius,
      segments,
    );

    camera.position.set(position.current.x, eyeHeight, position.current.z);
    camera.rotation.set(pitch.current, yaw.current, 0);
    onMove(position.current.x, position.current.z);
  });

  return null;
}
