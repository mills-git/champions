import { Suspense, useEffect, useMemo } from "react";
import { AdditiveBlending, BoxGeometry, Matrix4, MeshBasicMaterial, PlaneGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BASE,
  describeLabels,
  SHOWN_PER_EXHIBIT,
  visibleRooms,
  type Layout,
  type PlacedExhibit,
  type Tier,
  type Transform,
} from "@champions/cabinet-layout";
import { InstancedParts } from "./InstancedParts";
import { gold, plinth } from "./materials";
import { useModelParts, type Part } from "./parts";
import { standInParts, type Lod } from "./standIns";
import { labelTexture, radialTexture } from "./textures";

function box(width: number, height: number, depth: number, y: number, z: number) {
  return new BoxGeometry(width, height, depth).applyMatrix4(new Matrix4().makeTranslation(0, y, z));
}

/** A base with two risers behind the hero, so back rows of copies stand higher. */
const PLINTH_PARTS: Part[] = [
  {
    geometry: mergeGeometries([
      box(BASE.width, BASE.height, BASE.depth, BASE.height / 2, 0),
      box(BASE.width - 0.2, 0.14, 0.7, BASE.height + 0.07, -0.3),
      box(BASE.width - 0.2, 0.28, 0.35, BASE.height + 0.14, -0.475),
    ])!,
    material: plinth,
    matrix: new Matrix4(),
  },
  { geometry: box(BASE.width + 0.02, 0.02, BASE.depth + 0.02, BASE.height, 0), material: gold, matrix: new Matrix4() },
];

const GLOW_PARTS: Part[] = [
  {
    geometry: new PlaneGeometry(4, 4).rotateX(-Math.PI / 2).translate(0, 0.002, 0.6),
    material: new MeshBasicMaterial({
      map: radialTexture("rgba(120,90,40,0.5)", "rgba(0,0,0,0)"),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
    matrix: new Matrix4(),
  },
];

function baseTransform(exhibit: PlacedExhibit): Transform {
  return { x: exhibit.base.x, y: 0, z: exhibit.base.z, yaw: exhibit.base.yaw, scale: 1 };
}

function ModelInstances({ url, transforms }: { url: string; transforms: Transform[] }) {
  return <InstancedParts parts={useModelParts(url)} transforms={transforms} />;
}

function Copies({ exhibit, lod, transforms }: { exhibit: PlacedExhibit; lod: Lod; transforms: Transform[] }) {
  const model = exhibit.model?.[lod === 0 ? "lod0" : "lod1"];
  const standIn = (
    <InstancedParts parts={standInParts(exhibit.objectKind, lod, exhibit.placement)} transforms={transforms} />
  );
  if (!model) return standIn;
  // The stand-in shows while the model downloads, so a stand is never empty.
  return (
    <Suspense fallback={standIn}>
      <ModelInstances url={model.url} transforms={transforms} />
    </Suspense>
  );
}

function ExhibitCopies({ exhibit, near, shown }: { exhibit: PlacedExhibit; near: boolean; shown: number }) {
  const copies = useMemo(
    () => [exhibit.hero, ...exhibit.repeats].slice(0, Math.max(1, Math.min(shown, exhibit.count))),
    [exhibit, shown],
  );
  if (!near) return <Copies exhibit={exhibit} lod={1} transforms={copies.slice(0, 1)} />;
  return (
    <>
      <Copies exhibit={exhibit} lod={0} transforms={copies.slice(0, 1)} />
      <Copies exhibit={exhibit} lod={1} transforms={copies.slice(1)} />
    </>
  );
}

function Plaque({ exhibit }: { exhibit: PlacedExhibit }) {
  const texture = useMemo(
    () =>
      labelTexture(exhibit.honourName.toUpperCase(), [
        `${exhibit.count} ${exhibit.count === 1 ? "title" : "titles"} · ${describeLabels(exhibit.labels)}`,
      ]),
    [exhibit],
  );
  useEffect(() => () => texture.dispose(), [texture]);
  const { x, y, z, yaw } = exhibit.plaque;
  return (
    <mesh position={[x, y, z]} rotation-y={yaw}>
      <planeGeometry args={[1.7, 0.425]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

export function Exhibits({ layout, current, tier }: { layout: Layout; current: number; tier: Tier }) {
  const { shells, exhibitRooms } = visibleRooms(layout, current, tier);
  const structural = useMemo(
    () => layout.exhibits.filter((e) => shells.includes(e.roomIndex)).map(baseTransform),
    // Shells only change when the room does.
    [layout, shells.join()],
  );

  return (
    <>
      <InstancedParts parts={PLINTH_PARTS} transforms={structural} />
      <InstancedParts parts={GLOW_PARTS} transforms={structural} />
      {layout.exhibits
        .filter((e) => exhibitRooms.includes(e.roomIndex))
        .map((exhibit) => (
          <ExhibitCopies
            key={exhibit.designId}
            exhibit={exhibit}
            near={exhibit.roomIndex === current}
            shown={SHOWN_PER_EXHIBIT[tier]}
          />
        ))}
      {layout.exhibits
        .filter((e) => e.roomIndex === current)
        .map((exhibit) => (
          <Plaque key={exhibit.designId} exhibit={exhibit} />
        ))}
    </>
  );
}
