import { useCallback, useRef, useState } from "react";
import { roomAt, type Layout, type Waypoint } from "@champions/cabinet-layout";

export const EYE_HEIGHT = 1.6;
export const PLAYER_RADIUS = 0.3;

/** Follows the player around, so only the room they are in and its neighbours are drawn. */
export function usePlayerRoom(layout: Layout) {
  const [room, setRoom] = useState(0);
  const roomRef = useRef(0);
  const position = useRef<Waypoint>(layout.spawn);

  const onMove = useCallback(
    (visitor: Waypoint) => {
      position.current = visitor;
      const next = roomAt(layout, visitor.z);
      if (next !== roomRef.current) {
        roomRef.current = next;
        setRoom(next);
      }
    },
    [layout],
  );

  return { room, position, onMove };
}
