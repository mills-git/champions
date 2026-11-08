import { rectSegments, type Segment } from "./collision";

// Hand-written for the spike. Phase 3 replaces this with the layout generator.
export type TrophyKind = "cup" | "ring" | "figurative";

export type Plinth = {
  x: number;
  z: number;
  kind: TrophyKind;
  label: string;
  note: string;
  /** A pipeline-built model to show instead of the code-built trophy. */
  design?: string;
};

export const PLINTH_SIZE = 0.8;
export const PLINTH_HEIGHT = 1.05;

export const SPIKE_ROOM = {
  width: 12,
  depth: 9,
  height: 3.6,
  eyeHeight: 1.6,
  playerRadius: 0.3,
  start: { x: 0, z: 1.2, yaw: 0 },
  plinths: [
    { x: -3.6, z: -1.2, kind: "cup", label: "THE TALL CUP", note: "Built by the asset pipeline", design: "european-cup-team" },
    { x: 0, z: -2.4, kind: "figurative", label: "THE FIGURATIVE", note: "Stand-in until Meshy model" },
    { x: 3.6, z: -1.2, kind: "ring", label: "THE RING", note: "Shown enlarged" },
  ] satisfies Plinth[],
} as const;

export function spikeRoomSegments(): Segment[] {
  const { width, depth, plinths } = SPIKE_ROOM;
  const left = -width / 2;
  const right = width / 2;
  const back = -depth / 2;
  const front = depth / 2;
  return [
    { a: { x: left, z: back }, b: { x: right, z: back } },
    { a: { x: right, z: back }, b: { x: right, z: front } },
    { a: { x: right, z: front }, b: { x: left, z: front } },
    { a: { x: left, z: front }, b: { x: left, z: back } },
    ...plinths.flatMap((p) => rectSegments(p.x, p.z, PLINTH_SIZE, PLINTH_SIZE)),
  ];
}
