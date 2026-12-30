import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, type InstancedMesh, type Texture } from "three";
import {
  doorEase,
  ENTRANCE,
  hallDoors,
  MAX_DOOR_LEAVES,
  swingDoor,
  type HallDoor,
  type Layout,
  type Tier,
} from "@champions/cabinet-layout";
import { buildDoorLeaf, LEAF_WIDTH, WALL_INSET } from "./hallGeometry";
import type { PlayerCommands } from "../PlayerControls";
import { MAX_ARRIVAL_FRAME_SECONDS, useLamps } from "./lamps";
import { disposeMaterials, doorMaterials } from "./materials";
import type { SurfaceMaps } from "./surfaces";

/** Doors hang on the next room's side of the wall, just clear of its timber, so they can fold back flat. */
const HINGE_Z = WALL_INSET + 0.125;
/** Keeps a swing visible when a new room makes one frame slow. */
const MAX_FRAME_SECONDS = 0.05;
/** Just short of flat against the wall. */
const OPEN_ANGLE = Math.PI - 0.02;

/** Moves both leaves of a door. The right one is the left turned half way round. */
function placeLeaves(meshes: InstancedMesh[], first: number, door: HallDoor, amount: number, helper: Object3D) {
  const angle = doorEase(amount) * OPEN_ANGLE;
  [-1, 1].forEach((side, leaf) => {
    helper.position.set(side * LEAF_WIDTH, 0, door.z - HINGE_Z);
    helper.rotation.y = side < 0 ? angle : Math.PI - angle;
    helper.updateMatrix();
    for (const mesh of meshes) mesh.setMatrixAt(first + leaf, helper.matrix);
  });
}

type Props = {
  layout: Layout;
  room: number;
  tier: Tier;
  surfaces: SurfaceMaps | null;
  reflections: Texture | null;
  commands: PlayerCommands;
};

/**
 * Double doors between rooms. They hide the rooms that aren't drawn, and swing open as you reach the
 * one before, once the lamps have come on that far.
 */
export function HallDoors({ layout, room, tier, surfaces, reflections, commands }: Props) {
  const lamps = useLamps();
  const wood = useRef<InstancedMesh>(null);
  const brass = useRef<InstancedMesh>(null);
  /** How far open each door is, by the room it leads out of. Empty until the first frame. */
  const swings = useRef(new Map<number, number>());
  const helper = useMemo(() => new Object3D(), []);
  const still = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const doors = useMemo(() => hallDoors(layout, room), [layout, room]);
  const leaf = useMemo(() => buildDoorLeaf(tier === "low" ? "plain" : "full"), [tier]);
  const materials = useMemo(() => doorMaterials({ surfaces, reflections, lamps }), [surfaces, reflections, lamps]);

  useEffect(() => () => Object.values(leaf).forEach((geometry) => geometry.dispose()), [leaf]);
  useEffect(() => () => disposeMaterials(materials), [materials]);

  useFrame((_, delta) => {
    if (!wood.current || !brass.current) return;
    const meshes = [wood.current, brass.current];
    const walkingIn = commands.glide !== null && !commands.glide.skip;
    // Nothing swings for a visitor who starts inside: the doors around them are already open.
    const atOnce = still || (swings.current.size === 0 && !walkingIn);
    const seconds = Math.min(delta, walkingIn ? MAX_ARRIVAL_FRAME_SECONDS : MAX_FRAME_SECONDS);
    const next = new Map<number, number>();
    doors.forEach((door, index) => {
      const open = door.open && lamps.value <= door.z;
      // However the walk in ends, the entrance is open by then.
      const skip = atOnce || (door.room === ENTRANCE && !walkingIn);
      const amount = swingDoor(swings.current.get(door.room) ?? 0, skip ? door.open : open, skip ? Infinity : seconds);
      next.set(door.room, amount);
      placeLeaves(meshes, index * 2, door, amount, helper);
    });
    swings.current = next;
    for (const mesh of meshes) {
      mesh.count = doors.length * 2;
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  if (doors.length === 0) return null;
  return (
    <>
      {/* The leaves are far apart and move, so checking whether they are in view isn't worth it. */}
      <instancedMesh ref={wood} args={[leaf.walnut, materials.walnut, MAX_DOOR_LEAVES]} frustumCulled={false} />
      <instancedMesh ref={brass} args={[leaf.brass, materials.brass, MAX_DOOR_LEAVES]} frustumCulled={false} />
    </>
  );
}
