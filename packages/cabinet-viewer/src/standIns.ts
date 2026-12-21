import {
  BoxGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  SphereGeometry,
  SplineCurve,
  TorusGeometry,
  TorusKnotGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bronze, enamel, gold, jacketGreen, silver } from "./materials";
import type { Part } from "./parts";

// Code-built placeholders for designs without a pipeline model yet, one shape per kind of object.

export type Lod = 0 | 1;
type Piece = { geometry: BufferGeometry; material: Material };

const DETAIL: Record<Lod, { radial: number; profile: number; tube: number }> = {
  0: { radial: 24, profile: 32, tube: 24 },
  1: { radial: 10, profile: 12, tube: 8 },
};

function lathe(profile: readonly (readonly [number, number])[], lod: Lod) {
  const curve = new SplineCurve(profile.map(([r, y]) => new Vector2(r, y)));
  const points = curve.getPoints(DETAIL[lod].profile).map((p) => new Vector2(Math.max(0, p.x), p.y));
  return new LatheGeometry(points, DETAIL[lod].radial);
}

const STAND = [
  [0, 0],
  [0.12, 0],
  [0.125, 0.025],
  [0.07, 0.05],
  [0.035, 0.1],
  [0.03, 0.2],
  [0.05, 0.24],
  [0, 0.25],
] as const;

const CUP = [
  [0, 0],
  [0.12, 0],
  [0.125, 0.02],
  [0.1, 0.04],
  [0.06, 0.06],
  [0.034, 0.1],
  [0.026, 0.17],
  [0.03, 0.2],
  [0.056, 0.215],
  [0.03, 0.232],
  [0.042, 0.26],
  [0.095, 0.31],
  [0.13, 0.39],
  [0.146, 0.48],
  [0.15, 0.56],
  [0.158, 0.615],
  [0.148, 0.62],
  [0.138, 0.56],
  [0.12, 0.45],
  [0.07, 0.36],
  [0, 0.33],
] as const;

function handle(lod: Lod, mirror: boolean) {
  const side = mirror ? -1 : 1;
  const curve = new CatmullRomCurve3(
    [
      [0.145, 0.545],
      [0.235, 0.57],
      [0.285, 0.47],
      [0.21, 0.37],
      [0.125, 0.36],
    ].map(([x, y]) => new Vector3(side * x!, y!, 0)),
  );
  return new TubeGeometry(curve, DETAIL[lod].tube, 0.012, lod === 0 ? 8 : 4);
}

function at(geometry: BufferGeometry, x: number, y: number, z: number, rotateX = 0) {
  return geometry.applyMatrix4(new Matrix4().makeRotationX(rotateX).setPosition(x, y, z));
}

const MEDAL_METALS: Record<string, Material> = { silver, bronze };

function pieces(kind: string, lod: Lod, placement: string): Piece[] {
  const radial = DETAIL[lod].radial;
  switch (kind) {
    case "ball":
      return [
        { geometry: lathe(STAND, lod), material: gold },
        { geometry: at(new SphereGeometry(0.11, radial, radial / 2), 0, 0.35, 0), material: gold },
      ];
    case "medal":
      // Large and tilted back, so the face catches the overhead light rather than the dark room.
      return [
        { geometry: at(new BoxGeometry(0.3, 0.05, 0.16), 0, 0.025, 0), material: enamel },
        { geometry: at(new BoxGeometry(0.04, 0.2, 0.04), 0, 0.15, -0.03), material: enamel },
        {
          geometry: at(new CylinderGeometry(0.16, 0.16, 0.025, radial), 0, 0.36, 0, Math.PI / 2 - 0.35),
          material: MEDAL_METALS[placement] ?? gold,
        },
      ];
    case "plate":
    case "shield":
      return [
        { geometry: at(new BoxGeometry(0.24, 0.06, 0.12), 0, 0.03, 0), material: enamel },
        {
          geometry: at(new CylinderGeometry(0.19, 0.19, 0.02, kind === "shield" ? 6 : radial), 0, 0.26, 0, Math.PI / 2),
          material: kind === "plate" ? silver : gold,
        },
      ];
    case "plaque":
      return [
        { geometry: at(new BoxGeometry(0.3, 0.4, 0.04), 0, 0.2, 0), material: enamel },
        { geometry: at(new BoxGeometry(0.24, 0.3, 0.012), 0, 0.2, 0.024), material: gold },
      ];
    case "jacket":
      // A jacket hung on a small stand: body, rounded shoulders and sleeves, with a gold hanger.
      return [
        { geometry: at(new BoxGeometry(0.2, 0.04, 0.12), 0, 0.02, 0), material: enamel },
        { geometry: at(new BoxGeometry(0.26, 0.36, 0.08), 0, 0.3, 0), material: jacketGreen },
        {
          geometry: new CylinderGeometry(0.045, 0.045, 0.34, radial / 2).rotateZ(Math.PI / 2).translate(0, 0.47, 0),
          material: jacketGreen,
        },
        { geometry: at(new BoxGeometry(0.07, 0.3, 0.075), -0.17, 0.32, 0), material: jacketGreen },
        { geometry: at(new BoxGeometry(0.07, 0.3, 0.075), 0.17, 0.32, 0), material: jacketGreen },
        { geometry: at(new CylinderGeometry(0.008, 0.008, 0.1, 6), 0, 0.07, -0.05), material: gold },
        { geometry: at(new TorusGeometry(0.03, 0.006, 4, radial / 2), 0, 0.54, 0), material: gold },
      ];
    case "ring":
      return [
        { geometry: at(new TorusGeometry(0.1, 0.022, lod === 0 ? 12 : 6, radial), 0, 0.2, 0), material: gold },
        { geometry: at(new SphereGeometry(0.04, radial / 2, radial / 4), 0, 0.31, 0), material: enamel },
      ];
    case "belt":
      return [{ geometry: at(new TorusGeometry(0.16, 0.03, 6, radial), 0, 0.2, 0), material: silver }];
    case "figurative":
      return [
        { geometry: lathe(STAND, lod), material: gold },
        {
          geometry: at(
            new TorusKnotGeometry(0.1, 0.026, lod === 0 ? 80 : 32, lod === 0 ? 8 : 4, 2, 3),
            0,
            0.42,
            0,
            Math.PI / 2,
          ),
          material: gold,
        },
      ];
    default:
      return [
        { geometry: lathe(CUP, lod), material: gold },
        { geometry: handle(lod, false), material: gold },
        { geometry: handle(lod, true), material: gold },
      ];
  }
}

const cache = new Map<string, Part[]>();

/** One part per material, each geometry merged, so a stand-in costs at most three draws. */
export function standInParts(kind: string, lod: Lod, placement = "winner"): Part[] {
  const key = `${kind}:${lod}:${placement}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const byMaterial = new Map<Material, BufferGeometry[]>();
  for (const piece of pieces(kind, lod, placement)) {
    const geometry = piece.geometry.index ? piece.geometry.toNonIndexed() : piece.geometry;
    byMaterial.set(piece.material, [...(byMaterial.get(piece.material) ?? []), geometry]);
  }
  const parts = [...byMaterial].map(([material, geometries]) => ({
    material,
    geometry: mergeGeometries(geometries)!,
    matrix: new Matrix4(),
  }));
  cache.set(key, parts);
  return parts;
}

export function countTriangles(parts: Part[]): number {
  return parts.reduce((sum, part) => {
    const index = part.geometry.index;
    return sum + (index ? index.count : part.geometry.getAttribute("position").count) / 3;
  }, 0);
}
