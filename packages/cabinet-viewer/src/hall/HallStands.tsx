import { useEffect, useMemo } from "react";
import { Matrix4, MeshBasicMaterial, PlaneGeometry, type Texture } from "three";
import {
  describeLabels,
  SHOWN_PER_EXHIBIT,
  type Layout,
  type PlacedExhibit,
  type Tier,
  type Transform,
} from "@champions/cabinet-layout";
import { useStandTransforms } from "../Exhibits";
import { InstancedParts, PartShadows } from "../InstancedParts";
import type { Part } from "../parts";
import { radialTexture } from "../textures";
import { useLamps } from "./lamps";
import { disposeMaterials, plaqueMaterial, standMaterials } from "./materials";
import { plaqueTexture } from "./signs";
import { buildStand, PLATE, STAND_MATERIALS } from "./standGeometry";
import type { SurfaceMaps } from "./surfaces";

const PLAQUE_UNITS = { width: 518, height: 128 };
const PLAQUE_FACE = new PlaneGeometry(PLATE.width, PLATE.height);

function Plaque({ exhibit, tier, reflections }: { exhibit: PlacedExhibit; tier: Tier; reflections: Texture | null }) {
  const texture = useMemo(() => {
    const titles = `${exhibit.count} ${exhibit.count === 1 ? "title" : "titles"} · ${describeLabels(exhibit.labels)}`;
    return plaqueTexture(exhibit.honourName.toUpperCase(), titles, PLAQUE_UNITS.width, PLAQUE_UNITS.height, tier);
  }, [exhibit, tier]);
  const lamps = useLamps();
  const material = useMemo(() => plaqueMaterial(texture, reflections, lamps), [texture, reflections, lamps]);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => () => material.dispose(), [material]);
  const { x, z, yaw } = exhibit.base;
  const out = PLATE.front + 0.001;
  return (
    <mesh
      geometry={PLAQUE_FACE}
      material={material}
      position={[x + Math.sin(yaw) * out, PLATE.y, z + Math.cos(yaw) * out]}
      rotation-y={yaw}
    />
  );
}

/** A soft dark patch under a full-size trophy. Copies scale it down with them. */
const SHADOW_SIZE = 0.52;
const SHADOW_PARTS: Part[] = [
  {
    geometry: new PlaneGeometry(SHADOW_SIZE, SHADOW_SIZE).rotateX(-Math.PI / 2).translate(0, 0.004, -0.015),
    material: new MeshBasicMaterial({
      map: radialTexture("rgba(0,0,0,0.85)", "rgba(0,0,0,0)"),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
    matrix: new Matrix4(),
  },
];

/** One shadow under every trophy in the rooms shown in full. */
function TrophyShadows({ layout, full, tier }: { layout: Layout; full: readonly number[]; tier: Tier }) {
  const transforms = useMemo<Transform[]>(
    () =>
      layout.exhibits
        .filter((exhibit) => full.includes(exhibit.roomIndex))
        .flatMap(({ hero, repeats, count }) =>
          [hero, ...repeats].slice(0, Math.max(1, Math.min(SHOWN_PER_EXHIBIT[tier], count))),
        ),
    [layout, full, tier],
  );
  return <InstancedParts parts={SHADOW_PARTS} transforms={transforms} />;
}

type Props = {
  layout: Layout;
  room: number;
  /** Rooms shown with every trophy, plaque and shadow. */
  full: readonly number[];
  tier: Tier;
  surfaces: SurfaceMaps | null;
  reflections: Texture | null;
  /** Whether the spotlight is casting any. */
  shadows: boolean;
};

/** The hall's stands, with their engraved plaques and the shadows of the trophies on them. */
export function HallStands({ layout, room, full, tier, surfaces, reflections, shadows }: Props) {
  const stand = useMemo(() => buildStand(tier === "low" ? "plain" : "full"), [tier]);
  const lamps = useLamps();
  const materials = useMemo(() => standMaterials({ surfaces, reflections, lamps }), [surfaces, reflections, lamps]);
  useEffect(() => () => Object.values(stand).forEach((geometry) => geometry.dispose()), [stand]);
  useEffect(() => () => disposeMaterials(materials), [materials]);
  const parts = useMemo<Part[]>(
    () => STAND_MATERIALS.map((name) => ({ geometry: stand[name], material: materials[name], matrix: new Matrix4() })),
    [stand, materials],
  );
  const transforms = useStandTransforms(layout, room, tier);
  return (
    <>
      <PartShadows.Provider value={shadows}>
        <InstancedParts parts={parts} transforms={transforms} />
      </PartShadows.Provider>
      <TrophyShadows layout={layout} full={full} tier={tier} />
      {layout.exhibits
        .filter((exhibit) => full.includes(exhibit.roomIndex))
        .map((exhibit) => (
          <Plaque key={exhibit.designId} exhibit={exhibit} tier={tier} reflections={reflections} />
        ))}
    </>
  );
}
