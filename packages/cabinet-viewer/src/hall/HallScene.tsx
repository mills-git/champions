import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { visibleRooms, type Layout, type Tier } from "@champions/cabinet-layout";
import { EYE_HEIGHT, PLAYER_RADIUS, type SceneProps } from "../CabinetScene";
import { GLOW_PARTS, Plaques, PLINTH_PARTS, Trophies, useStandTransforms } from "../Exhibits";
import { InstancedParts } from "../InstancedParts";
import { PlayerControls } from "../PlayerControls";
import { HallDoors } from "./HallDoors";
import { HallEnvironment } from "./HallEnvironment";
import { HallShells } from "./HallShells";
import { disposeMaterials, standMaterials } from "./materials";
import { useSurfaces, type SurfaceMaps } from "./surfaces";

type StandsProps = { layout: Layout; room: number; tier: Tier; surfaces: SurfaceMaps | null };

/** The first cabinet's stands in the hall's wood and brass. */
function Stands({ layout, room, tier, surfaces }: StandsProps) {
  const reflections = useThree((state) => state.scene.environment);
  const materials = useMemo(() => standMaterials({ surfaces, reflections }), [surfaces, reflections]);
  useEffect(() => () => disposeMaterials(materials), [materials]);
  const parts = useMemo(
    () => PLINTH_PARTS.map((part, index) => ({ ...part, material: index === 0 ? materials.body : materials.top })),
    [materials],
  );
  const transforms = useStandTransforms(layout, room, tier);
  return (
    <>
      <InstancedParts parts={parts} transforms={transforms} />
      <InstancedParts parts={GLOW_PARTS} transforms={transforms} />
    </>
  );
}

/** The trophy hall: walnut, green plaster, stone and brass under warm lamps, on the first cabinet's floor plan. */
export function HallScene(props: SceneProps) {
  const { layout, title, start = layout.spawn, room, tier, commands, ...controls } = props;
  const surfaces = useSurfaces(tier);
  const reflections = useThree((state) => state.scene.environment);
  return (
    <>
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
      <HallDoors layout={layout} room={room} tier={tier} surfaces={surfaces} reflections={reflections} />
      <Stands layout={layout} room={room} tier={tier} surfaces={surfaces} />
      <Trophies layout={layout} current={room} tier={tier} commands={commands} />
      <Plaques layout={layout} current={room} />
      <PlayerControls
        {...controls}
        start={start}
        eyeHeight={EYE_HEIGHT}
        radius={PLAYER_RADIUS}
        segments={layout.segments}
        commands={commands}
      />
    </>
  );
}
