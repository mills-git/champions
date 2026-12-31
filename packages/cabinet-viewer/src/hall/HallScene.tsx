import { useThree } from "@react-three/fiber";
import { useMemo, type RefObject } from "react";
import {
  canMirrorFloor,
  fullRooms,
  visibleRooms,
  type Layout,
  type Tier,
  type Waypoint,
} from "@champions/cabinet-layout";
import type { PlayerInput } from "../input";
import { PartFinish } from "../InstancedParts";
import { PlayerControls, type PlayerCommands } from "../PlayerControls";
import { EYE_HEIGHT, PLAYER_RADIUS } from "../playerRoom";
import { Trophies } from "../Trophies";
import { HallDoors } from "./HallDoors";
import { HallEnvironment } from "./HallEnvironment";
import { HallMirror } from "./HallMirror";
import { HallShells } from "./HallShells";
import { HallStands } from "./HallStands";
import { Precompile } from "./Precompile";
import { LampsProvider, useArrival, useLampLitCopies } from "./lamps";
import { useSurfaces } from "./surfaces";

type Props = {
  layout: Layout;
  /** The cabinet owner's name, for the sign at the entrance. */
  title: string;
  /** Where the camera begins. Left out, just inside the first room. */
  start?: Waypoint;
  room: number;
  tier: Tier;
  input: PlayerInput;
  commands: PlayerCommands;
  onMove: (visitor: Waypoint) => void;
  onGlide?: (progress: number) => void;
  keyTarget?: RefObject<HTMLElement | null>;
  pointerLock?: boolean;
  /** For the window on a profile: plainer surfaces and floor, so the page around it loads sooner. */
  small?: boolean;
};

/** The walkable trophy hall, shared by the full viewer and the window on a profile. */
export function HallScene(props: Props) {
  const { layout, title, start = layout.spawn, room, tier, commands, small = false, ...controls } = props;
  const surfaces = useSurfaces(small ? "low" : tier);
  const lamps = useArrival(layout, room, commands);
  const lampLit = useLampLitCopies(lamps);
  const full = useMemo(() => fullRooms(layout, room, tier), [layout, room, tier]);
  const mirrored = useMemo(() => !small && canMirrorFloor(layout, tier), [layout, small, tier]);
  const reflections = useThree((state) => state.scene.environment);
  return (
    <LampsProvider value={lamps}>
      <color attach="background" args={["#0d0805"]} />
      <HallEnvironment />
      <HallShells
        layout={layout}
        rooms={visibleRooms(layout, room, tier).shells}
        title={title}
        tier={tier}
        surfaces={surfaces}
        reflections={reflections}
      />
      <HallDoors
        layout={layout}
        room={room}
        tier={tier}
        surfaces={surfaces}
        reflections={reflections}
        commands={commands}
      />
      <HallStands layout={layout} room={room} full={full} tier={tier} surfaces={surfaces} reflections={reflections} />
      {mirrored && <HallMirror layout={layout} />}
      <PartFinish.Provider value={lampLit}>
        <Trophies layout={layout} current={room} full={full} tier={tier} commands={commands} />
      </PartFinish.Provider>
      <PlayerControls
        {...controls}
        start={start}
        eyeHeight={EYE_HEIGHT}
        radius={PLAYER_RADIUS}
        segments={layout.segments}
        commands={commands}
      />
      {/* Last, so everything above is in the scene. Not needed for the small window on a profile. */}
      {!small && <Precompile after={surfaces} />}
    </LampsProvider>
  );
}
