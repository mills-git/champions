import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from "three";
import {
  bayCentres,
  bayEdges,
  DOOR_HALF_WIDTH,
  DOOR_HEIGHT,
  FOYER_PLAN,
  HALL_HEIGHT,
  hallLamps,
  HALL_WIDTH,
  type HallPlan,
} from "@champions/cabinet-layout";
import { lightmapUv, type Surface } from "./lightmap";

/**
 * The hall's rooms as triangles, merged by material so each material is one draw. Everything is in
 * the room's own frame: z runs from 0 at the entrance to -length. "plain" leaves out panelling and
 * other relief, for phones with no triangles to spare.
 */
export type Detail = "plain" | "full";
export type End = "door" | "solid";
export type ShellSpec = { plan: HallPlan; near: End; far: End; detail: Detail };

export type HallMaterial = "walnut" | "plaster" | "stone" | "brass" | "glow";
export const HALL_MATERIALS: readonly HallMaterial[] = ["walnut", "plaster", "stone", "brass", "glow"];

/** Half the thickness of the wall between two rooms, so a doorway has some depth. */
export const WALL_INSET = 0.12;

/** Metres one repeat of each photographed surface covers. */
export const REPEAT: Record<HallMaterial, number> = { walnut: 1.6, plaster: 2.4, stone: 2.6, brass: 1, glow: 1 };

const DADO_HEIGHT = 1.2;
const CORNICE_BOTTOM = HALL_HEIGHT - 0.42;
const CASING = 0.26;
const DOOR_OUTER = DOOR_HALF_WIDTH + CASING;
const HEADER_TOP = DOOR_HEIGHT + 0.34;
const PILASTER_HALF = 0.17;

type Point = readonly [number, number, number];
/** Two numbers: how far out from the wall, and how high (or how far along it). */
type Profile = readonly (readonly [number, number])[];

type Style = {
  material: HallMaterial;
  surface: Surface;
  /** Which way the wood grain runs, in the piece's own frame. */
  grain?: "x" | "y" | "z";
  shade?: number;
  tint?: string;
};

class Builder {
  private readonly buffers = new Map<
    HallMaterial,
    { p: number[]; n: number[]; uv: number[]; uv1: number[]; c: number[] }
  >();
  constructor(private readonly plan: HallPlan) {}

  /** Adds a flat four-sided face. Corners run anticlockwise seen from its front. */
  quad(corners: readonly [Point, Point, Point, Point], frame: Matrix4, style: Style) {
    const local = corners.map((c) => new Vector3(...c));
    const [a, b, c, d] = local as [Vector3, Vector3, Vector3, Vector3];
    const normal = new Vector3().subVectors(c, a).cross(new Vector3().subVectors(d, b)).normalize();
    const world = local.map((v) => v.clone().applyMatrix4(frame));
    const worldNormal = normal.clone().transformDirection(frame);
    const colour = new Color(style.tint ?? "#ffffff").multiplyScalar(
      (style.shade ?? 1) * relief(worldNormal.y, normal.z),
    );

    let buffer = this.buffers.get(style.material);
    if (!buffer) this.buffers.set(style.material, (buffer = { p: [], n: [], uv: [], uv1: [], c: [] }));
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const at = world[i]!;
      buffer.p.push(at.x, at.y, at.z);
      buffer.n.push(worldNormal.x, worldNormal.y, worldNormal.z);
      buffer.uv.push(...surfaceUv(local[i]!, normal, style));
      buffer.uv1.push(...lightmapUv(style.surface, at, this.plan));
      buffer.c.push(colour.r, colour.g, colour.b);
    }
  }

  /** A flat rectangle facing out of the wall. */
  panel(x0: number, x1: number, y0: number, y1: number, out: number, frame: Matrix4, style: Style) {
    if (x1 <= x0) return;
    this.quad(
      [
        [x0, y0, out],
        [x1, y0, out],
        [x1, y1, out],
        [x0, y1, out],
      ],
      frame,
      style,
    );
  }

  /** Runs a moulding along the wall. The profile lists [out, height] from bottom to top. */
  moulding(profile: Profile, x0: number, x1: number, frame: Matrix4, style: Style) {
    if (x1 <= x0) return;
    for (let i = 1; i < profile.length; i++) {
      const [outA, yA] = profile[i - 1]!;
      const [outB, yB] = profile[i]!;
      this.quad(
        [
          [x0, yA, outA],
          [x1, yA, outA],
          [x1, yB, outB],
          [x0, yB, outB],
        ],
        frame,
        style,
      );
    }
  }

  /** Runs a moulding up the wall. The profile lists [across, out] from left to right. */
  upright(profile: Profile, y0: number, y1: number, frame: Matrix4, style: Style) {
    for (let i = 1; i < profile.length; i++) {
      const [xA, outA] = profile[i - 1]!;
      const [xB, outB] = profile[i]!;
      this.quad(
        [
          [xA, y0, outA],
          [xB, y0, outB],
          [xB, y1, outB],
          [xA, y1, outA],
        ],
        frame,
        style,
      );
    }
  }

  /** A rectangular frame of mouldings. The profile lists [distance in from the edge, out]. */
  frame(profile: Profile, x0: number, x1: number, y0: number, y1: number, at: Matrix4, style: Style, filled: boolean) {
    const ring = ([inset, out]: readonly [number, number]): Point[] => [
      [x0 + inset, y0 + inset, out],
      [x1 - inset, y0 + inset, out],
      [x1 - inset, y1 - inset, out],
      [x0 + inset, y1 - inset, out],
    ];
    for (let i = 1; i < profile.length; i++) {
      const outer = ring(profile[i - 1]!);
      const inner = ring(profile[i]!);
      for (let side = 0; side < 4; side++) {
        const next = (side + 1) % 4;
        const grain = style.grain && (side % 2 === 0 ? "x" : "y");
        this.quad([outer[side]!, outer[next]!, inner[next]!, inner[side]!], at, { ...style, grain });
      }
    }
    if (filled) {
      const [inset, out] = profile[profile.length - 1]!;
      this.panel(x0 + inset, x1 - inset, y0 + inset, y1 - inset, out, at, style);
    }
  }

  build(): Record<HallMaterial, BufferGeometry> {
    const built = {} as Record<HallMaterial, BufferGeometry>;
    for (const material of HALL_MATERIALS) {
      const { p, n, uv, uv1, c } = this.buffers.get(material) ?? { p: [], n: [], uv: [], uv1: [], c: [] };
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(p, 3));
      geometry.setAttribute("normal", new Float32BufferAttribute(n, 3));
      geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      geometry.setAttribute("uv1", new Float32BufferAttribute(uv1, 2));
      geometry.setAttribute("color", new Float32BufferAttribute(c, 3));
      built[material] = geometry;
    }
    return built;
  }
}

/** Baked light ignores which way a small face points, so edges facing the lamps above are lifted here. */
function relief(up: number, out: number): number {
  return 0.85 + 0.45 * up * (1 - out * out) + 0.15 * out;
}

/** Lays the photographed surface flat on a face, with the grain (which runs along u) the right way round. */
function surfaceUv(at: Vector3, normal: Vector3, { material, grain = "x" }: Style): [number, number] {
  const facing = [Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z)];
  const axis = facing.indexOf(Math.max(...facing));
  const inPlane = [0, 1, 2].filter((i) => i !== axis);
  const along = { x: 0, y: 1, z: 2 }[grain];
  const u = inPlane.includes(along) ? along : inPlane[0]!;
  const v = inPlane.find((i) => i !== u)!;
  const position = at.toArray();
  return [position[u]! / REPEAT[material], position[v]! / REPEAT[material]];
}

const SKIRTING: Record<Detail, Profile> = {
  plain: [
    [0.05, 0],
    [0.05, 0.16],
    [0.015, 0.2],
  ],
  full: [
    [0.055, 0],
    [0.055, 0.13],
    [0.045, 0.15],
    [0.045, 0.165],
    [0.025, 0.19],
    [0.015, 0.2],
  ],
};
const DADO_RAIL: Record<Detail, Profile> = {
  plain: [
    [0.015, DADO_HEIGHT - 0.08],
    [0.06, DADO_HEIGHT],
    [0, DADO_HEIGHT],
  ],
  full: [
    [0.015, DADO_HEIGHT - 0.11],
    [0.03, DADO_HEIGHT - 0.08],
    [0.03, DADO_HEIGHT - 0.06],
    [0.065, DADO_HEIGHT - 0.03],
    [0.065, DADO_HEIGHT],
    [0, DADO_HEIGHT],
  ],
};
const BRASS_RAIL: Profile = [
  [0, DADO_HEIGHT],
  [0.03, DADO_HEIGHT],
  [0.03, DADO_HEIGHT + 0.025],
  [0, DADO_HEIGHT + 0.025],
];
const CORNICE: Record<Detail, Profile> = {
  plain: [
    [0, CORNICE_BOTTOM],
    [0.06, CORNICE_BOTTOM],
    [0.06, CORNICE_BOTTOM + 0.18],
    [0.3, HALL_HEIGHT],
  ],
  full: [
    [0, CORNICE_BOTTOM],
    [0.05, CORNICE_BOTTOM],
    [0.05, CORNICE_BOTTOM + 0.14],
    [0.09, CORNICE_BOTTOM + 0.16],
    [0.09, CORNICE_BOTTOM + 0.19],
    [0.13, CORNICE_BOTTOM + 0.215],
    [0.19, CORNICE_BOTTOM + 0.26],
    [0.23, CORNICE_BOTTOM + 0.33],
    [0.29, CORNICE_BOTTOM + 0.35],
    [0.29, HALL_HEIGHT],
  ],
};
/** Each is [distance in from the edge, out from the wall]. */
const RAISED_PANEL: Profile = [
  [0, 0.015],
  [0.012, 0.036],
  [0.035, 0.02],
  [0.07, 0.02],
  [0.11, 0.034],
];
const PLASTER_FRAME: Profile = [
  [0, 0],
  [0.015, 0.025],
  [0.045, 0.025],
  [0.06, 0.004],
];

const PANEL_WIDTH = 1.05;
const PANEL_GAP = 0.09;

/** A stretch of wall between doors or corners: panelling, rail, plaster and cornice. */
function wallSpan(b: Builder, x0: number, x1: number, frame: Matrix4, surface: Surface, detail: Detail) {
  const walnut: Style = { material: "walnut", surface };
  b.panel(x0, x1, 0, DADO_HEIGHT, 0.015, frame, walnut);
  b.moulding(SKIRTING[detail], x0, x1, frame, walnut);
  b.moulding(DADO_RAIL[detail], x0, x1, frame, walnut);
  b.moulding(BRASS_RAIL, x0, x1, frame, { material: "brass", surface });
  b.panel(x0, x1, DADO_HEIGHT, CORNICE_BOTTOM, 0, frame, { material: "plaster", surface });
  b.moulding(CORNICE[detail], x0, x1, frame, walnut);
  if (detail === "plain") return;

  const count = Math.max(1, Math.round((x1 - x0) / PANEL_WIDTH));
  const step = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const from = x0 + i * step + PANEL_GAP / 2;
    b.frame(
      RAISED_PANEL,
      from,
      from + step - PANEL_GAP,
      0.27,
      DADO_HEIGHT - 0.17,
      frame,
      { ...walnut, grain: "y" },
      true,
    );
  }
  const plaster: Style = { material: "plaster", surface };
  b.frame(PLASTER_FRAME, x0 + 0.22, x1 - 0.22, DADO_HEIGHT + 0.22, CORNICE_BOTTOM - 0.2, frame, plaster, false);
}

function pilaster(b: Builder, x: number, frame: Matrix4, surface: Surface, detail: Detail) {
  const shape = (half: number, out: number): Profile =>
    detail === "plain"
      ? [
          [x - half, 0],
          [x - half, out],
          [x + half, out],
          [x + half, 0],
        ]
      : [
          [x - half, 0],
          [x - half, out - 0.015],
          [x - half + 0.015, out],
          [x + half - 0.015, out],
          [x + half, out - 0.015],
          [x + half, 0],
        ];
  const walnut: Style = { material: "walnut", surface, grain: "y" };
  b.upright(shape(PILASTER_HALF, 0.09), 0, CORNICE_BOTTOM, frame, walnut);
  if (detail === "plain") return;
  // A block at the foot and the head, each finished with a brass band.
  b.upright(shape(PILASTER_HALF + 0.03, 0.12), 0, 0.3, frame, walnut);
  b.upright(shape(PILASTER_HALF + 0.03, 0.12), CORNICE_BOTTOM - 0.2, CORNICE_BOTTOM, frame, walnut);
  const left = x - PILASTER_HALF - 0.03;
  const right = x + PILASTER_HALF + 0.03;
  const band = (y: number): Profile => [
    [0.09, y],
    [0.128, y],
    [0.128, y + 0.025],
    [0.09, y + 0.025],
  ];
  b.moulding(band(0.3), left, right, frame, { material: "brass", surface });
  b.moulding(band(CORNICE_BOTTOM - 0.225), left, right, frame, { material: "brass", surface });
  b.frame(
    [
      [0, 0.09],
      [0.015, 0.075],
      [0.03, 0.082],
    ],
    x - 0.1,
    x + 0.1,
    0.42,
    CORNICE_BOTTOM - 0.34,
    frame,
    walnut,
    true,
  );
}

/** The timber round a doorway, seen from inside a room, and the brass line at its edge. */
function doorCasing(b: Builder, frame: Matrix4, surface: Surface, detail: Detail) {
  const upright: Style = { material: "walnut", surface, grain: "y" };
  const across: Style = { material: "walnut", surface };
  const side = (sign: number): Profile => {
    const profile: [number, number][] = [
      [-DOOR_OUTER, 0],
      [-DOOR_OUTER, 0.07],
      [-DOOR_OUTER + 0.05, 0.1],
      [-DOOR_HALF_WIDTH - 0.05, 0.1],
      [-DOOR_HALF_WIDTH, 0.06],
      [-DOOR_HALF_WIDTH, 0],
    ];
    return sign < 0 ? profile : profile.map(([x, out]) => [-x, out] as const).reverse();
  };
  b.upright(side(-1), 0, DOOR_HEIGHT, frame, upright);
  b.upright(side(1), 0, DOOR_HEIGHT, frame, upright);
  const header: Profile = [
    [0, DOOR_HEIGHT],
    [0.1, DOOR_HEIGHT],
    [0.1, HEADER_TOP - 0.14],
    [0.2, HEADER_TOP - 0.05],
    [0.2, HEADER_TOP],
    [0, HEADER_TOP],
  ];
  b.moulding(header, -DOOR_OUTER - 0.06, DOOR_OUTER + 0.06, frame, across);
  if (detail === "plain") return;
  const brass: Style = { material: "brass", surface };
  b.panel(-DOOR_OUTER, DOOR_OUTER, DOOR_HEIGHT + 0.045, DOOR_HEIGHT + 0.065, 0.104, frame, brass);
  for (const x of [-DOOR_HALF_WIDTH - 0.08, DOOR_HALF_WIDTH + 0.06])
    b.panel(x, x + 0.02, 0, DOOR_HEIGHT, 0.104, frame, brass);
}

/** The inside of a doorway, through the thickness of the wall. */
function doorJamb(b: Builder, z: number) {
  const w = DOOR_HALF_WIDTH;
  const [front, back] = [z + WALL_INSET, z - WALL_INSET];
  const frame = new Matrix4();
  const surface = "far";
  const style: Style = { material: "walnut", surface, grain: "y", shade: 0.8 };
  b.quad(
    [
      [-w, 0, front],
      [-w, 0, back],
      [-w, DOOR_HEIGHT, back],
      [-w, DOOR_HEIGHT, front],
    ],
    frame,
    style,
  );
  b.quad(
    [
      [w, 0, back],
      [w, 0, front],
      [w, DOOR_HEIGHT, front],
      [w, DOOR_HEIGHT, back],
    ],
    frame,
    style,
  );
  b.quad(
    [
      [-w, DOOR_HEIGHT, back],
      [w, DOOR_HEIGHT, back],
      [w, DOOR_HEIGHT, front],
      [-w, DOOR_HEIGHT, front],
    ],
    frame,
    { ...style, grain: "x" },
  );
}

function endWall(b: Builder, frame: Matrix4, surface: Surface, end: End, detail: Detail) {
  const half = HALL_WIDTH / 2;
  if (end === "solid") {
    wallSpan(b, -half, half, frame, surface, detail);
    for (const x of [-2.1, 2.1]) pilaster(b, x, frame, surface, detail);
    return;
  }
  wallSpan(b, -half, -DOOR_OUTER, frame, surface, detail);
  wallSpan(b, DOOR_OUTER, half, frame, surface, detail);
  b.panel(-DOOR_OUTER, DOOR_OUTER, HEADER_TOP, CORNICE_BOTTOM, 0, frame, { material: "plaster", surface });
  b.moulding(CORNICE[detail], -DOOR_OUTER, DOOR_OUTER, frame, { material: "walnut", surface });
  doorCasing(b, frame, surface, detail);
}

const STONE_BORDER = "#d9c7a4";

/** Dark stone with a paler band set in from the walls. */
function floor(b: Builder, plan: HallPlan) {
  /** Turns the wall frame to lie on the floor: x stays across, and up the wall becomes further in. */
  const frame = new Matrix4().makeRotationX(-Math.PI / 2);
  const stone: Style = { material: "stone", surface: "floor" };
  const half = HALL_WIDTH / 2;
  const rings: Profile = [
    [0, 0],
    [1.72, 0],
    [1.9, 0],
  ];
  const [outer, band, inner] = rings;
  b.frame([outer!, band!], -half, half, 0, plan.length, frame, stone, false);
  b.frame([band!, inner!], -half, half, 0, plan.length, frame, { ...stone, tint: STONE_BORDER, shade: 2.4 }, false);
  b.frame([inner!], -half, half, 0, plan.length, frame, stone, true);
}

const BEAM_DROP = 0.26;

/** A coffered ceiling: dark plaster crossed by walnut beams. */
function ceiling(b: Builder, plan: HallPlan, detail: Detail) {
  const half = HALL_WIDTH / 2;
  /** Lies face down: x stays across, and up the wall becomes nearer the entrance. */
  const across = new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, HALL_HEIGHT, -plan.length);
  b.panel(-half, half, 0, plan.length, 0, across, {
    material: "plaster",
    surface: "ceiling",
    tint: "#e8d3b0",
    shade: 2,
  });

  const wood: Style = { material: "walnut", surface: "ceiling" };
  const beam = (at: number, width: number, drop: number): Profile =>
    detail === "plain"
      ? [
          [0, at - width],
          [drop, at - width],
          [drop, at + width],
          [0, at + width],
        ]
      : [
          [0, at - width - 0.06],
          [drop * 0.45, at - width - 0.06],
          [drop * 0.6, at - width],
          [drop, at - width],
          [drop, at + width],
          [drop * 0.6, at + width],
          [drop * 0.45, at + width + 0.06],
          [0, at + width + 0.06],
        ];
  for (const z of bayEdges(plan)) b.moulding(beam(z + plan.length, 0.15, BEAM_DROP), -half, half, across, wood);
  const asUpright = (profile: Profile): Profile => profile.map(([out, x]) => [x, out] as const);
  for (const x of [-1.6, 1.6]) {
    b.upright(asUpright(beam(x, 0.11, BEAM_DROP - 0.05)), 0, plan.length, across, { ...wood, grain: "y" });
  }
}

/** A brass ring and a glowing disc for every lamp. */
function lampFittings(b: Builder, plan: HallPlan, detail: Detail) {
  const sides = detail === "plain" ? 6 : 16;
  const frame = new Matrix4();
  for (const lamp of hallLamps(plan)) {
    const y = HALL_HEIGHT - 0.03;
    const at = (turn: number, radius: number, height: number): Point => {
      const angle = (turn / sides) * Math.PI * 2;
      return [lamp.x + Math.cos(angle) * radius, height, lamp.z + Math.sin(angle) * radius];
    };
    for (let i = 0; i < sides; i += 2) {
      const centre: Point = [lamp.x, y, lamp.z];
      b.quad([centre, at(i, 0.09, y), at(i + 1, 0.09, y), at(i + 2, 0.09, y)], frame, {
        material: "glow",
        surface: "ceiling",
      });
    }
    if (detail === "plain") continue;
    for (let i = 0; i < sides; i++) {
      const brass: Style = { material: "brass", surface: "ceiling" };
      b.quad(
        [at(i, 0.09, y - 0.03), at(i, 0.14, y - 0.03), at(i + 1, 0.14, y - 0.03), at(i + 1, 0.09, y - 0.03)],
        frame,
        brass,
      );
      b.quad(
        [at(i, 0.14, y - 0.03), at(i, 0.14, HALL_HEIGHT), at(i + 1, 0.14, HALL_HEIGHT), at(i + 1, 0.14, y - 0.03)],
        frame,
        brass,
      );
    }
  }
}

export function buildShell({ plan, near, far, detail }: ShellSpec): Record<HallMaterial, BufferGeometry> {
  const b = new Builder(plan);
  const half = HALL_WIDTH / 2;
  const middle = -plan.length / 2;
  const left = new Matrix4().makeRotationY(Math.PI / 2).setPosition(-half, 0, middle);
  const right = new Matrix4().makeRotationY(-Math.PI / 2).setPosition(half, 0, middle);

  // Pilasters split each side wall into bays, so the panelling lines up with the stands.
  const edges = bayEdges(plan).map((z) => middle - z);
  const stops = [-plan.length / 2, ...edges, plan.length / 2];
  for (const [frame, surface, sign] of [
    [left, "left", 1],
    [right, "right", -1],
  ] as const) {
    const along = sign === 1 ? stops : stops.map((x) => -x).reverse();
    for (let i = 1; i < along.length; i++) wallSpan(b, along[i - 1]!, along[i]!, frame, surface, detail);
    for (const x of edges) pilaster(b, x * sign, frame, surface, detail);
  }

  endWall(b, new Matrix4().makeTranslation(0, 0, -plan.length + WALL_INSET), "far", far, detail);
  endWall(b, new Matrix4().makeRotationY(Math.PI).setPosition(0, 0, -WALL_INSET), "near", near, detail);
  if (far === "door") doorJamb(b, -plan.length);

  floor(b, plan);
  ceiling(b, plan, detail);
  lampFittings(b, plan, detail);
  return b.build();
}

/** Slightly larger than half the doorway, so no light shows round a shut door. */
export const LEAF_WIDTH = DOOR_HALF_WIDTH + 0.03;
const LEAF_HEIGHT = DOOR_HEIGHT + 0.03;
const LEAF_HALF_DEPTH = 0.02;
/** Each is [bottom, top] of a panel: a tall one above a short one, split at the height of the dado. */
const LEAF_PANELS = [
  [0.16, 0.92],
  [1.12, LEAF_HEIGHT - 0.16],
] as const;

/**
 * One leaf of a double door. It hangs from x = 0 and reaches to x = LEAF_WIDTH, the same on both
 * sides, so turning it half way round makes the other leaf.
 */
export function buildDoorLeaf(detail: Detail): Pick<Record<HallMaterial, BufferGeometry>, "walnut" | "brass"> {
  // Doors move, so they aren't in the baked light and any room's plan will do.
  const b = new Builder(FOYER_PLAN);
  const wood: Style = { material: "walnut", surface: "far", grain: "y" };
  const brass: Style = { material: "brass", surface: "far" };
  const d = LEAF_HALF_DEPTH;
  for (const front of [true, false]) {
    const face = front ? new Matrix4() : new Matrix4().makeRotationY(Math.PI);
    /** The back is seen from the other side, where the leaf runs the other way. */
    const span = (from: number, to: number): [number, number] => (front ? [from, to] : [-to, -from]);
    b.panel(...span(0, LEAF_WIDTH), 0, LEAF_HEIGHT, d, face, wood);
    const plate = span(LEAF_WIDTH - 0.13, LEAF_WIDTH - 0.06);
    b.panel(...plate, 0.9, 1.3, d + 0.004, face, brass);
    if (detail === "plain") continue;
    const relief: Profile = RAISED_PANEL.map(([inset, out]) => [inset, d + (out - 0.015) * 0.6]);
    for (const [bottom, top] of LEAF_PANELS) {
      b.frame(relief, ...span(0.15, LEAF_WIDTH - 0.19), bottom, top, face, wood, true);
    }
    const [left, right] = span(LEAF_WIDTH - 0.11, LEAF_WIDTH - 0.08);
    const bar: Profile = [
      [left, d],
      [left, d + 0.03],
      [right, d + 0.03],
      [right, d],
    ];
    b.upright(bar, 0.96, 1.24, face, brass);
  }
  const edge = new Matrix4();
  b.quad(
    [
      [LEAF_WIDTH, 0, d],
      [LEAF_WIDTH, 0, -d],
      [LEAF_WIDTH, LEAF_HEIGHT, -d],
      [LEAF_WIDTH, LEAF_HEIGHT, d],
    ],
    edge,
    wood,
  );
  b.quad(
    [
      [0, LEAF_HEIGHT, d],
      [LEAF_WIDTH, LEAF_HEIGHT, d],
      [LEAF_WIDTH, LEAF_HEIGHT, -d],
      [0, LEAF_HEIGHT, -d],
    ],
    edge,
    { ...wood, grain: "x" },
  );
  const { walnut, brass: metal } = b.build();
  return { walnut, brass: metal };
}

export function shellTriangles(shell: Record<HallMaterial, BufferGeometry>): number {
  return HALL_MATERIALS.reduce((sum, material) => sum + shell[material].getAttribute("position").count / 3, 0);
}
