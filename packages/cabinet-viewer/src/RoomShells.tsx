import { useEffect, useMemo } from "react";
import { BoxGeometry, DoubleSide, Matrix4, PlaneGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DOOR_HALF_WIDTH, DOOR_HEIGHT, type Layout, type Room } from "@champions/cabinet-layout";
import { gold } from "./materials";
import { labelTexture, wallTexture } from "./textures";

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

function Shell({ layout, room, nextTitle }: { layout: Layout; room: Room; nextTitle?: string }) {
  const { width, height } = layout;
  const length = room.zFrom - room.zTo;
  const centreZ = (room.zFrom + room.zTo) / 2;

  const geometry = useMemo(() => {
    const walls = mergeGeometries([
      plane(length, height, -width / 2, height / 2, centreZ, Math.PI / 2),
      plane(length, height, width / 2, height / 2, centreZ, -Math.PI / 2),
      ...endWall(width, height, room.zTo, 0, nextTitle !== undefined),
      ...(room.index === 0 ? endWall(width, height, room.zFrom, Math.PI, false) : []),
    ])!;
    const trims = mergeGeometries(
      [0.09, height - 0.28].flatMap((y) =>
        [-1, 1].map((side) =>
          new BoxGeometry(0.04, 0.025, length).applyMatrix4(new Matrix4().makeTranslation(side * (width / 2 - 0.02), y, centreZ)),
        ),
      ),
    )!;
    return { walls, trims };
  }, [width, height, length, centreZ, room, nextTitle]);

  const sign = useMemo(() => (nextTitle ? labelTexture(`NEXT: ${nextTitle.toUpperCase()}`, []) : null), [nextTitle]);
  useEffect(
    () => () => {
      geometry.walls.dispose();
      geometry.trims.dispose();
      sign?.dispose();
    },
    [geometry, sign],
  );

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
        <mesh position={[0, (DOOR_HEIGHT + height) / 2, room.zTo + 0.02]}>
          <planeGeometry args={[2.4, 0.6]} />
          <meshBasicMaterial map={sign} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

export function RoomShells({ layout, rooms }: { layout: Layout; rooms: number[] }) {
  return (
    <>
      {rooms.map((index) => (
        <Shell
          key={index}
          layout={layout}
          room={layout.rooms[index]!}
          nextTitle={layout.rooms[index + 1]?.title}
        />
      ))}
    </>
  );
}
