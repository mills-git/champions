import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { canMirrorFloor, fullRooms, HALL_ROOMS, visibleRooms } from "@champions/cabinet-layout";
import { EYE_HEIGHT, PLAYER_RADIUS, type SceneProps } from "../CabinetScene";
import { Trophies } from "../Exhibits";
import { PartFinish } from "../InstancedParts";
import { PlayerControls } from "../PlayerControls";
import { HallDoors } from "./HallDoors";
import { HallEnvironment } from "./HallEnvironment";
import { HallMirror } from "./HallMirror";
import { HallShells } from "./HallShells";
import { HallStands } from "./HallStands";
import { LampsProvider, useArrival, useLampLitCopies } from "./lamps";
import { useSurfaces } from "./surfaces";

/** The trophy hall: walnut, green plaster, stone and brass under warm lamps, on the first cabinet's floor plan. */
export function HallScene(props: SceneProps & { small?: boolean }) {
  const { layout, title, start = layout.spawn, room, tier, commands, small = false, ...controls } = props;
  /** A small window can't show the finest surfaces, and the page around it loads sooner without them. */
  const surfaces = useSurfaces(small ? "low" : tier);
  const lamps = useArrival(layout, room, commands);
  const lampLit = useLampLitCopies(lamps);
  const full = useMemo(() => fullRooms(layout, room, tier, HALL_ROOMS[tier]), [layout, room, tier]);
  const mirrored = useMemo(() => !small && canMirrorFloor(layout, tier, HALL_ROOMS[tier]), [layout, small, tier]);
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
    </LampsProvider>
  );
}
