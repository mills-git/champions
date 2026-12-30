import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { BASE, standLight, type Vec3 } from "@champions/cabinet-layout";
import { REPEAT, type Detail } from "./hallGeometry";
import { lightColour } from "./lightmap";

/**
 * A stand in the hall: a panelled walnut body with a brass line, under a stone slab and two stone
 * steps. It fills the space the layout keeps for a stand (`BASE`), so trophies sit on it and visitors
 * can't walk through it. Its frame is x along the wall, y up and z towards the aisle, and its light is baked
 * into its vertex colours. The back is left out, because it is against the wall.
 */
export type StandMaterial = "walnut" | "stone" | "brass";
export const STAND_MATERIALS: readonly StandMaterial[] = ["walnut", "stone", "brass"];

const HALF_WIDTH = BASE.width / 2;
const HALF_DEPTH = BASE.depth / 2;
const SLAB = 0.06;
const SLAB_BOTTOM = BASE.height - SLAB;
/** How far the wood sits in from the slab above it. */
const BODY_INSET = 0.045;
/** The plate behind the engraved plaque, which is laid on its face. */
export const PLATE = { width: 1.62, height: 0.4, y: 0.45, front: HALF_DEPTH - BODY_INSET + 0.018 } as const;

/** The steps the back rows of copies stand on. Their tops and fronts match the layout's rows. */
const STEPS = [
  { top: BASE.height + 0.14, back: -HALF_DEPTH, front: 0.05 },
  { top: BASE.height + 0.28, back: -HALF_DEPTH, front: -0.3 },
];
const STEP_INSET = 0.1;

type Corner = { at: Vec3; normal: Vec3 };
type Style = { material: StandMaterial; grain?: "along" | "up"; shade?: (at: Vec3) => number };
/** A point on an outline seen from above, and the way it faces. */
type PathPoint = { x: number; z: number; nx: number; nz: number };
/** Each is [out from the outline, height], from bottom to top. */
type Profile = readonly (readonly [number, number])[];

/** One clear slab of the stone photograph, between its joints: left, right, bottom and top. */
const STONE_TILE = { u0: 0.075, u1: 0.455, v0: 0.566, v1: 0.78 };

function surfaceUv(at: Vec3, normal: Vec3, { material, grain }: Style): [number, number] {
  if (material === "stone") {
    const across = at.x / BASE.width + 0.5;
    // Vertical edges carry on from the top, so veins run over them.
    const deep = Math.min(1, Math.max(0, (at.z + HALF_DEPTH + (BASE.height - at.y) * 0.5) / BASE.depth));
    const { u0, u1, v0, v1 } = STONE_TILE;
    return [u0 + across * (u1 - u0), v0 + deep * (v1 - v0)];
  }
  const along = Math.abs(normal.x) > Math.abs(normal.z) ? at.z : at.x;
  const [u, v] = grain === "up" ? [at.y, along] : [along, at.y];
  return [u / REPEAT.walnut, v / REPEAT.walnut];
}

function hasArea(points: Vec3[]): boolean {
  const [a, b, c] = points.map(({ x, y, z }) => new Vector3(x, y, z)) as [Vector3, Vector3, Vector3];
  return b.sub(a).cross(c.sub(a)).lengthSq() > 1e-14;
}

class StandBuilder {
  private readonly buffers: Record<StandMaterial, { p: number[]; n: number[]; uv: number[]; c: number[] }> = {
    walnut: { p: [], n: [], uv: [], c: [] },
    stone: { p: [], n: [], uv: [], c: [] },
    brass: { p: [], n: [], uv: [], c: [] },
  };

  /** Four corners, anticlockwise seen from the front. */
  quad(corners: readonly [Corner, Corner, Corner, Corner], style: Style) {
    const buffer = this.buffers[style.material];
    // Square corners make triangles with no area, which would only cost time.
    const triangles = [
      [0, 1, 2],
      [0, 2, 3],
    ].filter((triangle) => hasArea(triangle.map((i) => corners[i]!.at)));
    for (const i of triangles.flat()) {
      const { at, normal } = corners[i]!;
      const shade = style.shade?.(at) ?? 1;
      buffer.p.push(at.x, at.y, at.z);
      buffer.n.push(normal.x, normal.y, normal.z);
      buffer.uv.push(...surfaceUv(at, normal, style));
      buffer.c.push(...lightColour(standLight(at, normal)).map((level) => level * shade));
    }
  }

  /** A flat face split into a grid, so light can vary across it. `at` maps 0 to 1 each way to a point. */
  grid(at: (across: number, up: number) => Vec3, normal: Vec3, columns: number, rows: number, style: Style) {
    const corner = (i: number, j: number): Corner => ({ at: at(i / columns, j / rows), normal });
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        this.quad([corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)], style);
      }
    }
  }

  /** Runs a profile round an outline, with smooth shading wherever either bends gently. */
  wrap(path: readonly PathPoint[], profile: Profile, style: Style) {
    const slopes = profile.slice(1).map(([out, y], i) => {
      const [dOut, dY] = [out - profile[i]![0], y - profile[i]![1]];
      const length = Math.hypot(dOut, dY);
      return { out: dY / length, up: -dOut / length };
    });
    /** The way the profile faces at one end of a segment: shared with its neighbour unless there is a sharp edge. */
    const facing = (segment: number, end: 0 | 1) => {
      const own = slopes[segment]!;
      const other = slopes[segment + (end === 0 ? -1 : 1)];
      if (!other || own.out * other.out + own.up * other.up < 0.6) return own;
      const [out, up] = [own.out + other.out, own.up + other.up];
      const length = Math.hypot(out, up);
      return { out: out / length, up: up / length };
    };
    const corner = (point: PathPoint, segment: number, end: 0 | 1): Corner => {
      const [out, y] = profile[segment + end]!;
      const face = facing(segment, end);
      return {
        at: { x: point.x + point.nx * out, y, z: point.z + point.nz * out },
        normal: { x: point.nx * face.out, y: face.up, z: point.nz * face.out },
      };
    };
    for (let i = 1; i < path.length; i++) {
      const [from, to] = [path[i - 1]!, path[i]!];
      slopes.forEach((_, s) => {
        this.quad([corner(from, s, 0), corner(to, s, 0), corner(to, s, 1), corner(from, s, 1)], style);
      });
    }
  }

  build(): Record<StandMaterial, BufferGeometry> {
    const geometry = (material: StandMaterial) => {
      const { p, n, uv, c } = this.buffers[material];
      return new BufferGeometry()
        .setAttribute("position", new Float32BufferAttribute(p, 3))
        .setAttribute("normal", new Float32BufferAttribute(n, 3))
        .setAttribute("uv", new Float32BufferAttribute(uv, 2))
        .setAttribute("color", new Float32BufferAttribute(c, 3));
    };
    return { walnut: geometry("walnut"), stone: geometry("stone"), brass: geometry("brass") };
  }
}

/**
 * Round the left side, front and right side of a box, seen from above. Corners are rounded by
 * `radius`, and square when `steps` is 0. Long sides are split so light can vary along them.
 */
function outline(halfWidth: number, back: number, front: number, radius: number, steps: number, splits: number) {
  const points: PathPoint[] = [];
  const side = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, count: number) => {
    for (let i = 0; i <= count; i++) {
      points.push({ x: x0 + ((x1 - x0) * i) / count, z: z0 + ((z1 - z0) * i) / count, nx, nz });
    }
  };
  const bend = (cx: number, cz: number, from: number) => {
    for (let i = 1; i < steps; i++) {
      const angle = from + ((Math.PI / 2) * i) / steps;
      const [nx, nz] = [Math.sin(angle), Math.cos(angle)];
      points.push({ x: cx + nx * radius, z: cz + nz * radius, nx, nz });
    }
  };
  side(-halfWidth, back, -halfWidth, front - radius, -1, 0, 1);
  bend(-halfWidth + radius, front - radius, -Math.PI / 2);
  side(-halfWidth + radius, front, halfWidth - radius, front, 0, 1, splits);
  bend(halfWidth - radius, front - radius, 0);
  side(halfWidth, front - radius, halfWidth, back, 1, 0, 1);
  return points;
}

/** A rounded top edge for stone, ending where the flat top begins. */
function roundedEdge(bottom: number, top: number, radius: number, steps: number): [number, number][] {
  const edge: [number, number][] = [[0, bottom]];
  for (let i = 0; i <= steps; i++) {
    const angle = ((Math.PI / 2) * i) / steps;
    edge.push([-radius + Math.cos(angle) * radius, top - radius + Math.sin(angle) * radius]);
  }
  return edge;
}

const UP: Vec3 = { x: 0, y: 1, z: 0 };

/** The flat top of the slab or a step. Its back edge is darkened where the next step rises from it. */
function flatTop(
  b: StandBuilder,
  box: { halfWidth: number; back: number; front: number; y: number },
  detail: Detail,
  riser: boolean,
) {
  const { halfWidth, back, front, y } = box;
  const [columns, rows] = detail === "plain" ? [1, 1] : [6, 3];
  const shade = riser && detail === "full" ? (at: Vec3) => 1 - 0.5 * Math.exp(-(at.z - back) / 0.06) : undefined;
  b.grid(
    (across, up) => ({
      x: (across * 2 - 1) * halfWidth,
      y,
      z: front + (back - front) * (detail === "full" ? up ** 0.5 : up),
    }),
    UP,
    columns,
    rows,
    { material: "stone", shade },
  );
}

function buildPlain(b: StandBuilder) {
  const body = outline(HALF_WIDTH - BODY_INSET, -HALF_DEPTH, HALF_DEPTH - BODY_INSET, 0, 0, 1);
  const square = (halfWidth: number, front: number) => outline(halfWidth, -HALF_DEPTH, front, 0, 0, 1);
  b.wrap(
    body,
    [
      [0, 0],
      [0, SLAB_BOTTOM - 0.02],
    ],
    { material: "walnut" },
  );
  b.wrap(
    body,
    [
      [0.01, SLAB_BOTTOM - 0.02],
      [0.01, SLAB_BOTTOM],
    ],
    { material: "brass" },
  );
  b.wrap(
    square(HALF_WIDTH, HALF_DEPTH),
    [
      [0, SLAB_BOTTOM],
      [0, BASE.height],
    ],
    { material: "stone" },
  );
  flatTop(b, { halfWidth: HALF_WIDTH, back: STEPS[0]!.front, front: HALF_DEPTH, y: BASE.height }, "plain", true);
  STEPS.forEach(({ top, front }, i) => {
    const halfWidth = HALF_WIDTH - STEP_INSET;
    const bottom = i === 0 ? BASE.height : STEPS[i - 1]!.top;
    b.wrap(
      square(halfWidth, front),
      [
        [0, bottom],
        [0, top],
      ],
      { material: "stone" },
    );
    flatTop(b, { halfWidth, back: STEPS[i + 1]?.front ?? -HALF_DEPTH, front, y: top }, "plain", i === 0);
  });
}

const EDGE_RADIUS = 0.022;

function buildFull(b: StandBuilder) {
  const body = outline(HALF_WIDTH - BODY_INSET, -HALF_DEPTH, HALF_DEPTH - BODY_INSET, 0.03, 3, 6);
  /** A dark recess at the floor, a moulded foot, the body, and a moulding that spreads out to carry the slab. */
  const wood: Profile = [
    [-0.03, 0],
    [-0.03, 0.06],
    [0.022, 0.06],
    [0.022, 0.13],
    [0.012, 0.15],
    [0, 0.165],
    [0, SLAB_BOTTOM - 0.075],
    [0.008, SLAB_BOTTOM - 0.055],
    [0.025, SLAB_BOTTOM - 0.035],
    [0.025, SLAB_BOTTOM - 0.02],
  ];
  b.wrap(body, wood, { material: "walnut", shade: (at) => (at.y < 0.06 ? 0.35 : 1) });
  b.wrap(
    body,
    [
      [0.03, SLAB_BOTTOM - 0.02],
      [0.03, SLAB_BOTTOM],
    ],
    { material: "brass" },
  );

  const slab = outline(HALF_WIDTH, -HALF_DEPTH, HALF_DEPTH, 0.04, 3, 6);
  b.wrap(slab, roundedEdge(SLAB_BOTTOM, BASE.height, EDGE_RADIUS, 3), { material: "stone" });
  flatTop(
    b,
    { halfWidth: HALF_WIDTH - EDGE_RADIUS, back: STEPS[0]!.front, front: HALF_DEPTH - EDGE_RADIUS, y: BASE.height },
    "full",
    true,
  );
  STEPS.forEach(({ top, front }, i) => {
    const halfWidth = HALF_WIDTH - STEP_INSET;
    const bottom = i === 0 ? BASE.height : STEPS[i - 1]!.top;
    const edge = roundedEdge(bottom, top, 0.015, 2);
    b.wrap(outline(halfWidth, -HALF_DEPTH, front, 0.025, 2, 4), edge, {
      material: "stone",
      shade: (at) => (at.y < bottom + 0.001 ? 0.55 : 1),
    });
    const back = STEPS[i + 1]?.front ?? -HALF_DEPTH;
    flatTop(b, { halfWidth: halfWidth - 0.015, back, front: front - 0.015, y: top }, "full", i === 0);
  });

  sidePanels(b);
}

/** A raised panel on each end of the body, matching the walls. */
function sidePanels(b: StandBuilder) {
  const rings = [
    [0, 0.001],
    [0.012, 0.018],
    [0.035, 0.005],
    [0.06, 0.005],
    [0.1, 0.016],
  ] as const;
  const [bottom, top] = [0.22, SLAB_BOTTOM - 0.12];
  const [back, front] = [-HALF_DEPTH + 0.1, HALF_DEPTH - BODY_INSET - 0.1];
  for (const side of [-1, 1]) {
    const ring = ([inset, out]: readonly [number, number]): Vec3[] => {
      const x = side * (HALF_WIDTH - BODY_INSET + out);
      // Anticlockwise seen from outside: the left end's front is on the right, and the right end's on the left.
      const [near, far] = side < 0 ? [back + inset, front - inset] : [front - inset, back + inset];
      return [
        { x, y: bottom + inset, z: near },
        { x, y: bottom + inset, z: far },
        { x, y: top - inset, z: far },
        { x, y: top - inset, z: near },
      ];
    };
    const facing = { x: side, y: 0, z: 0 };
    const relief = [0.75, 1, 1.25, 1];
    for (let i = 1; i < rings.length; i++) {
      const [outer, inner] = [ring(rings[i - 1]!), ring(rings[i]!)];
      const falls = rings[i]![1] < rings[i - 1]![1];
      for (let edge = 0; edge < 4; edge++) {
        const next = (edge + 1) % 4;
        const level = rings[i]![1] === rings[i - 1]![1] ? 1 : relief[falls ? (edge + 2) % 4 : edge]!;
        const corners = [outer[edge]!, outer[next]!, inner[next]!, inner[edge]!].map((at) => ({ at, normal: facing }));
        b.quad(corners as [Corner, Corner, Corner, Corner], { material: "walnut", grain: "up", shade: () => level });
      }
    }
    const face = ring(rings[rings.length - 1]!).map((at) => ({ at, normal: facing }));
    b.quad(face as [Corner, Corner, Corner, Corner], { material: "walnut", grain: "up" });
  }
}

/** The brass plate the plaque is engraved on: just its edges, because the plaque covers its face. */
function plateEdges(b: StandBuilder) {
  const { width, height, y, front } = PLATE;
  const back = HALF_DEPTH - BODY_INSET;
  const [w, h] = [width / 2, height / 2];
  const at = (x: number, up: number, z: number): Vec3 => ({ x, y: y + up, z });
  const edge = (from: [number, number], to: [number, number], normal: Vec3) => {
    const corners = [at(...from, back), at(...to, back), at(...to, front), at(...from, front)];
    b.quad(corners.map((point) => ({ at: point, normal })) as [Corner, Corner, Corner, Corner], { material: "brass" });
  };
  edge([-w, -h], [w, -h], { x: 0, y: -1, z: 0 });
  edge([w, -h], [w, h], { x: 1, y: 0, z: 0 });
  edge([w, h], [-w, h], { x: 0, y: 1, z: 0 });
  edge([-w, h], [-w, -h], { x: -1, y: 0, z: 0 });
}

export function buildStand(detail: Detail): Record<StandMaterial, BufferGeometry> {
  const b = new StandBuilder();
  if (detail === "plain") buildPlain(b);
  else {
    buildFull(b);
    plateEdges(b);
  }
  return b.build();
}
