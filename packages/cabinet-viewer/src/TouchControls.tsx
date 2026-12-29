import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import type { PlayerInput } from "./input";

const JOYSTICK_RADIUS = 56;

const knobStyle = {
  position: "absolute",
  width: 56,
  height: 56,
  marginLeft: -28,
  marginTop: -28,
  borderRadius: "50%",
  background: "rgba(233, 185, 73, 0.55)",
  border: "2px solid #e9b949",
  display: "none",
  pointerEvents: "none",
} as const;

type Props = {
  input: PlayerInput;
  lookOnly?: boolean;
  /** Called on every press, so the page can tell the controls have been found. */
  onUse?: () => void;
};

/** Left half of the view is a floating joystick, right half is look. With `lookOnly`, it is all look. */
export function TouchControls({ input, lookOnly, onUse }: Props) {
  const stick = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const look = useRef<{ id: number; x: number; y: number } | null>(null);
  const knob = useRef<HTMLDivElement>(null);

  const moveKnob = (x: number, y: number, visible: boolean) => {
    if (!knob.current) return;
    knob.current.style.display = visible ? "block" : "none";
    knob.current.style.left = `${x}px`;
    knob.current.style.top = `${y}px`;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const { pointerId: id, clientX: x, clientY: y } = event;
    event.currentTarget.setPointerCapture(id);
    onUse?.();
    // The view may sit part way down a page, so the knob is placed within it, not on the screen.
    const box = event.currentTarget.getBoundingClientRect();
    if (!lookOnly && x - box.left < box.width / 2) {
      if (stick.current) return;
      stick.current = { id, x, y, left: box.left, top: box.top };
      moveKnob(x - box.left, y - box.top, true);
    } else if (!look.current) {
      look.current = { id, x, y };
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (stick.current?.id === id) {
      const dx = x - stick.current.x;
      const dy = y - stick.current.y;
      const distance = Math.hypot(dx, dy);
      const scale = distance > JOYSTICK_RADIUS ? JOYSTICK_RADIUS / distance : 1;
      input.strafe = (dx * scale) / JOYSTICK_RADIUS;
      input.forward = (-dy * scale) / JOYSTICK_RADIUS;
      const { left, top } = stick.current;
      moveKnob(stick.current.x - left + dx * scale, stick.current.y - top + dy * scale, true);
    } else if (look.current?.id === id) {
      input.lookX += x - look.current.x;
      input.lookY += y - look.current.y;
      look.current.x = x;
      look.current.y = y;
    }
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (stick.current?.id === event.pointerId) {
      stick.current = null;
      input.strafe = 0;
      input.forward = 0;
      moveKnob(0, 0, false);
    } else if (look.current?.id === event.pointerId) {
      look.current = null;
    }
  };

  return (
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      style={{ position: "absolute", inset: 0, zIndex: 1, touchAction: "none" }}
    >
      <div ref={knob} style={knobStyle} />
    </div>
  );
}
