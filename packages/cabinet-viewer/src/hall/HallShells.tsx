import { useEffect, useMemo } from "react";
import type { Texture } from "three";
import {
  cabinetSummary,
  describeSummary,
  DOOR_HEIGHT,
  FOYER_PLAN,
  HALL_HEIGHT,
  roomPlan,
  type HallPlan,
  type Layout,
  type Tier,
} from "@champions/cabinet-layout";
import { buildShell, HALL_MATERIALS, WALL_INSET, type End } from "./hallGeometry";
import { lightmapTexture, prepareLight } from "./lightmap";
import { useLamps } from "./lamps";
import { disposeMaterials, shellMaterials, signMaterial } from "./materials";
import { letteringTexture, plaqueTexture } from "./signs";
import type { SurfaceMaps } from "./surfaces";

type Finish = { tier: Tier; surfaces: SurfaceMaps | null; reflections: Texture | null };

type ShellProps = Finish & {
  plan: HallPlan;
  zFrom: number;
  near: End;
  far: End;
  /** Hangs over the far doorway. */
  sign?: { texture: Texture; width: number; height: number };
};

/** Between the top of the doorway's timber and the cornice. */
const SIGN_Y = (DOOR_HEIGHT + HALL_HEIGHT) / 2;

function Shell({ plan, zFrom, near, far, sign, tier, surfaces, reflections }: ShellProps) {
  const { length, slots } = plan;
  const lamps = useLamps();
  const shell = useMemo(
    () => buildShell({ plan: { length, slots }, near, far, detail: tier === "low" ? "plain" : "full" }),
    [length, slots, near, far, tier],
  );
  const lightMap = useMemo(() => lightmapTexture({ length, slots }, tier), [length, slots, tier]);
  const materials = useMemo(
    () => shellMaterials({ surfaces, reflections, lamps, lightMap }),
    [surfaces, reflections, lamps, lightMap],
  );
  const lettering = useMemo(() => sign && signMaterial(sign.texture, lamps), [sign, lamps]);

  useEffect(() => () => Object.values(shell).forEach((geometry) => geometry.dispose()), [shell]);
  useEffect(() => () => lightMap.dispose(), [lightMap]);
  useEffect(() => () => disposeMaterials(materials), [materials]);
  useEffect(() => () => sign?.texture.dispose(), [sign]);
  useEffect(() => () => lettering?.dispose(), [lettering]);

  return (
    <group position-z={zFrom}>
      {HALL_MATERIALS.map((name) => (
        <mesh key={name} geometry={shell[name]} material={materials[name]} />
      ))}
      {sign && (
        <mesh position={[0, SIGN_Y, -length + WALL_INSET + 0.03]} material={lettering}>
          <planeGeometry args={[sign.width, sign.height]} />
        </mesh>
      )}
    </group>
  );
}

function RoomShell({ layout, index, ...finish }: Finish & { layout: Layout; index: number }) {
  const plan = useMemo(() => roomPlan(layout, index), [layout, index]);
  const nextTitle = layout.rooms[index + 1]?.title;
  const sign = useMemo(
    () =>
      nextTitle
        ? {
            texture: plaqueTexture(`NEXT: ${nextTitle.toUpperCase()}`, null, 512, 90, finish.tier),
            width: 2.4,
            height: 0.42,
          }
        : undefined,
    [nextTitle, finish.tier],
  );
  return (
    <Shell
      {...finish}
      plan={plan}
      zFrom={layout.rooms[index]!.zFrom}
      near="door"
      far={nextTitle ? "door" : "solid"}
      sign={sign}
    />
  );
}

/** The welcome hall, with the name over the first doorway. */
function FoyerShell({ layout, title, ...finish }: Finish & { layout: Layout; title: string }) {
  /** Narrow enough for a portrait phone to read the whole of it from the start point. */
  const sign = useMemo(
    () => ({ texture: letteringTexture(title, describeSummary(cabinetSummary(layout))), width: 3, height: 0.75 }),
    [layout, title],
  );
  return <Shell {...finish} plan={FOYER_PLAN} zFrom={layout.foyer.zFrom} near="solid" far="door" sign={sign} />;
}

type Props = Finish & { layout: Layout; rooms: number[]; title: string };

export function HallShells({ layout, rooms, title, ...finish }: Props) {
  const { tier } = finish;
  useMemo(() => prepareLight(layout, tier), [layout, tier]);
  return (
    <>
      {rooms.includes(0) && <FoyerShell layout={layout} title={title} {...finish} />}
      {rooms.map((index) => (
        <RoomShell key={index} layout={layout} index={index} {...finish} />
      ))}
    </>
  );
}
