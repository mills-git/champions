import { useCallback, useRef, useState, type RefObject } from "react";
import { roomAt, visibleRooms, type Layout, type Tier, type Waypoint } from "@champions/cabinet-layout";
import { Exhibits } from "./Exhibits";
import type { PlayerInput } from "./input";
import { PlayerControls, type PlayerCommands } from "./PlayerControls";
import { RoomShells } from "./RoomShells";
import { StudioEnvironment } from "./StudioEnvironment";

export const EYE_HEIGHT = 1.6;
export const PLAYER_RADIUS = 0.3;

/** Follows the player around, so only the room they are in and its neighbours are drawn. */
export function usePlayerRoom(layout: Layout) {
  const [room, setRoom] = useState(0);
  const roomRef = useRef(0);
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

  return { room, position, onMove };
}

export type SceneProps = {
  layout: Layout;
  /** The cabinet owner's name, for the sign at the entrance. */
  title: string;
  /** Where the camera begins. Left out, just inside the first room. */
  start?: Waypoint;
  room: number;
  tier: Tier;
  input: PlayerInput;
  commands: PlayerCommands;
  onMove: (x: number, z: number) => void;
  onGlide?: (progress: number) => void;
  keyTarget?: RefObject<HTMLElement | null>;
  pointerLock?: boolean;
};

/** The walkable room itself, shared by the full viewer and the window on a profile. */
export function CabinetScene(props: SceneProps) {
  const {
    layout,
    title,
    start = layout.spawn,
    room,
    tier,
    input,
    commands,
    onMove,
    onGlide,
    keyTarget,
    pointerLock,
  } = props;
  return (
    <>
      <color attach="background" args={["#030714"]} />
      <StudioEnvironment />
      <ambientLight intensity={0.35} color="#8ea6e8" />
      <RoomShells layout={layout} rooms={visibleRooms(layout, room, tier).shells} title={title} />
      <Exhibits layout={layout} current={room} tier={tier} commands={commands} />
      <PlayerControls
        start={start}
        eyeHeight={EYE_HEIGHT}
        radius={PLAYER_RADIUS}
        segments={layout.segments}
        input={input}
        commands={commands}
        onMove={onMove}
        onGlide={onGlide}
        keyTarget={keyTarget}
        pointerLock={pointerLock}
      />
    </>
  );
}
