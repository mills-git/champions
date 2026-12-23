import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import type { PerspectiveCamera } from "three";
import type { Shift } from "./viewShift";

/** Higher is snappier. Matches the camera's own easing into a close-up. */
const EASE_RATE = 7;

/** Eases the picture across to `target`, without moving the camera, so the panel never covers the trophy. */
export function ShiftView({ target }: { target: RefObject<Shift> }) {
  const shown = useRef<Shift>({ x: 0, y: 0 });

  useFrame(({ camera, size }, delta) => {
    const view = camera as PerspectiveCamera;
    const amount = 1 - Math.exp(-EASE_RATE * Math.min(delta, 0.1));
    shown.current.x += (target.current.x - shown.current.x) * amount;
    shown.current.y += (target.current.y - shown.current.y) * amount;
    const { x, y } = shown.current;
    if (Math.abs(x) + Math.abs(y) < 0.5) {
      if (view.view?.enabled) view.clearViewOffset();
      return;
    }
    view.setViewOffset(size.width, size.height, x, y, size.width, size.height);
  });

  return null;
}
