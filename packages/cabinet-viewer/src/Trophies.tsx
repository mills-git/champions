import { Suspense, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import {
  SHOWN_PER_EXHIBIT,
  visibleRooms,
  type Layout,
  type PlacedExhibit,
  type Tier,
  type Transform,
} from "@champions/cabinet-layout";
import { InstancedParts } from "./InstancedParts";
import type { PlayerCommands } from "./PlayerControls";
import { useModelParts } from "./parts";
import { standInParts, type Lod } from "./standIns";

function baseTransform(exhibit: PlacedExhibit): Transform {
  return { x: exhibit.base.x, y: 0, z: exhibit.base.z, yaw: exhibit.base.yaw, scale: 1 };
}

function ModelInstances({ url, transforms }: { url: string; transforms: Transform[] }) {
  return <InstancedParts parts={useModelParts(url)} transforms={transforms} />;
}

type StandCopies = { exhibit: PlacedExhibit; lod: Lod; transforms: Transform[]; fallback?: ReactNode };

function Copies({ exhibit, lod, transforms, fallback }: StandCopies) {
  const model = exhibit.model?.[lod === 0 ? "lod0" : "lod1"];
  const standIn = (
    <InstancedParts parts={standInParts(exhibit.objectKind, lod, exhibit.placement)} transforms={transforms} />
  );
  if (!model) return standIn;
  // The stand-in shows while the model downloads, so a stand is never empty.
  return (
    <Suspense fallback={fallback ?? standIn}>
      <ModelInstances url={model.url} transforms={transforms} />
    </Suspense>
  );
}

/** Higher is snappier. */
const TURN_EASE_RATE = 12;

/** The front trophy of a stand, in a group of its own so it can be turned while looked at closely. */
function Hero({ exhibit, commands }: { exhibit: PlacedExhibit; commands: PlayerCommands }) {
  const group = useRef<Group>(null);
  const { x, y, z, yaw, scale } = exhibit.hero;
  const transforms = useMemo(() => [{ x: 0, y: 0, z: 0, yaw, scale }], [yaw, scale]);

  useFrame((_, delta) => {
    if (!group.current) return;
    const goal = commands.turn?.designId === exhibit.designId ? commands.turn.angle : 0;
    const current = group.current.rotation.y;
    // The short way round, so leaving after several spins doesn't unwind them all.
    const gap = Math.atan2(Math.sin(goal - current), Math.cos(goal - current));
    group.current.rotation.y = current + gap * (1 - Math.exp(-TURN_EASE_RATE * Math.min(delta, 0.1)));
  });

  return (
    <group ref={group} position={[x, y, z]}>
      <Copies
        exhibit={exhibit}
        lod={0}
        transforms={transforms}
        // A trophy already seen from the next room keeps that version until the detailed one arrives.
        fallback={<Copies exhibit={exhibit} lod={1} transforms={transforms} />}
      />
    </group>
  );
}

type CopiesProps = {
  exhibit: PlacedExhibit;
  near: boolean;
  shown: number;
  commands: PlayerCommands;
};

function ExhibitCopies({ exhibit, near, shown, commands }: CopiesProps) {
  const copies = useMemo(
    () => [exhibit.hero, ...exhibit.repeats].slice(0, Math.max(1, Math.min(shown, exhibit.count))),
    [exhibit, shown],
  );
  if (!near) return <Copies exhibit={exhibit} lod={1} transforms={copies} />;
  return (
    <>
      <Hero exhibit={exhibit} commands={commands} />
      <Copies exhibit={exhibit} lod={1} transforms={copies.slice(1)} />
    </>
  );
}

/** Where every stand in the drawn rooms goes. */
export function useStandTransforms(layout: Layout, current: number, tier: Tier): Transform[] {
  const { shells } = visibleRooms(layout, current, tier);
  return useMemo(
    () => layout.exhibits.filter((e) => shells.includes(e.roomIndex)).map(baseTransform),
    // Shells only change when the room does.
    [layout, shells.join()],
  );
}

type Props = {
  layout: Layout;
  current: number;
  full: readonly number[];
  tier: Tier;
  commands: PlayerCommands;
};

/** The trophies on their stands, without the stands. Rooms in `full` show every copy, and others only one. */
export function Trophies({ layout, current, tier, commands, full }: Props) {
  const { exhibitRooms } = visibleRooms(layout, current, tier);
  return layout.exhibits
    .filter((e) => exhibitRooms.includes(e.roomIndex))
    .map((exhibit) => (
      <ExhibitCopies
        key={exhibit.designId}
        exhibit={exhibit}
        near={exhibit.roomIndex === current}
        shown={exhibit.roomIndex === current || full.includes(exhibit.roomIndex) ? SHOWN_PER_EXHIBIT[tier] : 1}
        commands={commands}
      />
    ));
}
