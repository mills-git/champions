import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import { fullRooms, HALL_ROOMS, hallExtras, visibleRooms, type HallExtras } from "@champions/cabinet-layout";
import { EYE_HEIGHT, PLAYER_RADIUS, type SceneProps } from "../CabinetScene";
import { Trophies } from "../Exhibits";
import { PartFinish, PartShadows } from "../InstancedParts";
import { PlayerControls } from "../PlayerControls";
import { HallDoors } from "./HallDoors";
import { HallEnvironment } from "./HallEnvironment";
import { HallMirror } from "./HallMirror";
import { HallShells } from "./HallShells";
import { HallSpotlight } from "./HallSpotlight";
import { HallStands } from "./HallStands";
import { LampsProvider, useArrival, useLampLitCopies } from "./lamps";
import { useSurfaces } from "./surfaces";

/**
 * The mirrored floor is on wherever it is affordable. The spotlight is on trial, so it only shows
 * with `?extras=spotlight` or `?extras=both` in the address. `?extras=none` turns off the mirror too.
 */
function chosenExtras(affordable: HallExtras): HallExtras {
  const asked = new URLSearchParams(window.location.search).get("extras") ?? "mirror";
  return {
    mirror: affordable.mirror && ["mirror", "both"].includes(asked),
    spotlight: affordable.spotlight && ["spotlight", "both"].includes(asked),
  };
}

/** The trophy hall: walnut, green plaster, stone and brass under warm lamps, on the first cabinet's floor plan. */
export function HallScene(props: SceneProps) {
  const { layout, title, start = layout.spawn, room, tier, commands, ...controls } = props;
  const surfaces = useSurfaces(tier);
  const lamps = useArrival(layout, room, commands);
  const lampLit = useLampLitCopies(lamps);
  const full = useMemo(() => fullRooms(layout, room, tier, HALL_ROOMS[tier]), [layout, room, tier]);
  const extras = useMemo(() => chosenExtras(hallExtras(layout, tier, HALL_ROOMS[tier])), [layout, tier]);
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
      <HallStands
        layout={layout}
        room={room}
        full={full}
        tier={tier}
        surfaces={surfaces}
        reflections={reflections}
        shadows={extras.spotlight}
      />
      {extras.mirror && <HallMirror layout={layout} />}
      {extras.spotlight && <HallSpotlight layout={layout} />}
      <PartFinish.Provider value={lampLit}>
        <PartShadows.Provider value={extras.spotlight}>
          <Trophies layout={layout} current={room} full={full} tier={tier} commands={commands} />
        </PartShadows.Provider>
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
