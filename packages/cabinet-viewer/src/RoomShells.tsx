import { useEffect, useMemo } from "react";
import { BoxGeometry, DoubleSide, Matrix4, PlaneGeometry, type BufferGeometry, type Texture } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { cabinetSummary, describeSummary, DOOR_HALF_WIDTH, DOOR_HEIGHT, type Layout } from "@champions/cabinet-layout";
import { gold } from "./materials";
import { entranceTexture, labelTexture, wallTexture } from "./textures";

const lightmap = wallTexture();

function plane(width: number, height: number, x: number, y: number, z: number, yaw: number) {
  return new PlaneGeometry(width, height).applyMatrix4(new Matrix4().makeRotationY(yaw).setPosition(x, y, z));
}

/** An end wall, with a doorway cut out unless it closes the building. */
function endWall(width: number, height: number, z: number, yaw: number, withDoor: boolean): BufferGeometry[] {
  if (!withDoor) return [plane(width, height, 0, height / 2, z, yaw)];
  const side = width / 2 - DOOR_HALF_WIDTH;
  const lintel = height - DOOR_HEIGHT;
  return [
    plane(side, height, -(DOOR_HALF_WIDTH + side / 2), height / 2, z, yaw),
    plane(side, height, DOOR_HALF_WIDTH + side / 2, height / 2, z, yaw),
    plane(DOOR_HALF_WIDTH * 2, lintel, 0, DOOR_HEIGHT + lintel / 2, z, yaw),
  ];
}

type EndWall = "solid" | "door" | "open";

type ShellProps = {
  width: number;
  height: number;
  zFrom: number;
  zTo: number;
  /** The wall nearest the entrance, and the far one. "open" leaves it to the neighbour that shares it. */
  near: EndWall;
  far: EndWall;
  /** Hangs over the far doorway. */
  sign?: { texture: Texture; width: number; height: number };
};

function Shell({ width, height, zFrom, zTo, near, far, sign }: ShellProps) {
  const length = zFrom - zTo;
  const centreZ = (zFrom + zTo) / 2;

  const geometry = useMemo(() => {
    const walls = mergeGeometries([
      plane(length, height, -width / 2, height / 2, centreZ, Math.PI / 2),
      plane(length, height, width / 2, height / 2, centreZ, -Math.PI / 2),
      ...(far === "open" ? [] : endWall(width, height, zTo, 0, far === "door")),
      ...(near === "open" ? [] : endWall(width, height, zFrom, Math.PI, near === "door")),
    ])!;
    const trims = mergeGeometries(
      [0.09, height - 0.28].flatMap((y) =>
        [-1, 1].map((side) =>
          new BoxGeometry(0.04, 0.025, length).applyMatrix4(
            new Matrix4().makeTranslation(side * (width / 2 - 0.02), y, centreZ),
          ),
        ),
      ),
    )!;
    return { walls, trims };
  }, [width, height, length, zFrom, zTo, centreZ, near, far]);

  useEffect(
    () => () => {
      geometry.walls.dispose();
      geometry.trims.dispose();
    },
    [geometry],
  );
  useEffect(() => () => sign?.texture.dispose(), [sign]);

  return (
    <group>
      <mesh geometry={geometry.walls}>
        <meshBasicMaterial map={lightmap} side={DoubleSide} />
      </mesh>
      <mesh geometry={geometry.trims} material={gold} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, centreZ]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial color="#0c1a3e" metalness={0.3} roughness={0.42} envMapIntensity={0.35} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, height, centreZ]}>
        <planeGeometry args={[width, length]} />
        <meshBasicMaterial color="#0d1a40" />
      </mesh>
      {sign && (
        <mesh position={[0, (DOOR_HEIGHT + height) / 2, zTo + 0.02]}>
          <planeGeometry args={[sign.width, sign.height]} />
          <meshBasicMaterial map={sign.texture} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

function RoomShell({ layout, index }: { layout: Layout; index: number }) {
  const room = layout.rooms[index]!;
  const nextTitle = layout.rooms[index + 1]?.title;
  const sign = useMemo(
    () =>
      nextTitle
        ? { texture: labelTexture(`NEXT: ${nextTitle.toUpperCase()}`, []), width: 2.4, height: 0.6 }
        : undefined,
    [nextTitle],
  );
  return (
    <Shell
      width={layout.width}
      height={layout.height}
      zFrom={room.zFrom}
      zTo={room.zTo}
      near={index === 0 ? "door" : "open"}
      far={nextTitle ? "door" : "solid"}
      sign={sign}
    />
  );
}

/** The welcome hall, with the name over the first doorway. The first room draws that wall. */
function FoyerShell({ layout, title }: { layout: Layout; title: string }) {
  /** Narrow enough for a portrait phone to read the whole of it from the start point. */
  const sign = useMemo(
    () => ({ texture: entranceTexture(title, describeSummary(cabinetSummary(layout))), width: 3, height: 0.75 }),
    [layout, title],
  );
  return (
    <Shell
      width={layout.width}
      height={layout.height}
      zFrom={layout.foyer.zFrom}
      zTo={0}
      near="solid"
      far="open"
      sign={sign}
    />
  );
}

export function RoomShells({ layout, rooms, title }: { layout: Layout; rooms: number[]; title: string }) {
  return (
    <>
      {rooms.includes(0) && <FoyerShell layout={layout} title={title} />}
      {rooms.map((index) => (
        <RoomShell key={index} layout={layout} index={index} />
      ))}
    </>
  );
}
