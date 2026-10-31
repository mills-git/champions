import { useMemo } from "react";
import {
  CatmullRomCurve3,
  LatheGeometry,
  Matrix4,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { enamel, gold, silver } from "./materials";
import type { TrophyKind } from "./spikeRoom";

function latheFromProfile(profile: readonly (readonly [number, number])[], segments = 48) {
  const curve = new SplineCurve(profile.map(([r, y]) => new Vector2(r, y)));
  const points = curve.getPoints(64).map((p) => new Vector2(Math.max(0, p.x), p.y));
  return new LatheGeometry(points, segments);
}

const CUP_PROFILE = [
  [0, 0], [0.12, 0], [0.125, 0.02], [0.1, 0.04], [0.06, 0.06], [0.034, 0.1],
  [0.026, 0.17], [0.03, 0.2], [0.056, 0.215], [0.03, 0.232], [0.042, 0.26],
  [0.095, 0.31], [0.13, 0.39], [0.146, 0.48], [0.15, 0.56], [0.158, 0.615],
  [0.148, 0.62], [0.138, 0.56], [0.12, 0.45], [0.07, 0.36], [0, 0.33],
] as const;

function Cup() {
  const body = useMemo(() => latheFromProfile(CUP_PROFILE), []);
  const handle = useMemo(() => {
    const curve = new CatmullRomCurve3([
      new Vector3(0.145, 0.545, 0),
      new Vector3(0.235, 0.57, 0),
      new Vector3(0.285, 0.47, 0),
      new Vector3(0.21, 0.37, 0),
      new Vector3(0.125, 0.36, 0),
    ]);
    return new TubeGeometry(curve, 32, 0.012, 8);
  }, []);
  return (
    <group>
      <mesh geometry={body} material={gold} />
      <mesh geometry={handle} material={gold} />
      <mesh geometry={handle} material={gold} rotation-y={Math.PI} />
    </group>
  );
}

const RING_PROFILE = [
  [0.082, -0.03], [0.1, -0.034], [0.112, -0.022], [0.116, 0], [0.112, 0.022],
  [0.1, 0.034], [0.082, 0.03], [0.08, 0], [0.082, -0.03],
] as const;

const PAVE_COUNT = 14;

function Ring() {
  const band = useMemo(() => latheFromProfile(RING_PROFILE, 64), []);
  const crown = useMemo(
    () => latheFromProfile([[0, 0], [0.058, 0], [0.066, 0.012], [0.056, 0.03], [0, 0.034]], 32),
    [],
  );
  const pave = useMemo(
    () =>
      Array.from({ length: PAVE_COUNT }, (_, i) => {
        const angle = (i / PAVE_COUNT) * Math.PI * 2;
        return new Matrix4().makeTranslation(Math.cos(angle) * 0.049, 0.03, Math.sin(angle) * 0.049);
      }),
    [],
  );
  return (
    // The band's axis lies flat, so that the hole faces the viewer.
    <group position-y={0.2}>
      <mesh geometry={band} material={gold} rotation-x={Math.PI / 2} />
      <group position-y={0.102}>
        <mesh geometry={crown} material={gold} />
        <mesh material={enamel} position-y={0.034} scale={[1, 0.42, 1]}>
          <sphereGeometry args={[0.036, 24, 16]} />
        </mesh>
        {pave.map((matrix, i) => (
          <mesh key={i} material={silver} matrix={matrix} matrixAutoUpdate={false}>
            <icosahedronGeometry args={[0.006, 0]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function FigurativeStandIn() {
  const base = useMemo(
    () =>
      latheFromProfile(
        [[0, 0], [0.13, 0], [0.135, 0.03], [0.09, 0.06], [0.04, 0.1], [0.028, 0.2], [0.05, 0.25], [0, 0.26]],
      ),
    [],
  );
  return (
    <group>
      <mesh geometry={base} material={gold} />
      <mesh material={gold} position-y={0.42} rotation-x={Math.PI / 2}>
        <torusKnotGeometry args={[0.11, 0.028, 128, 12, 2, 3]} />
      </mesh>
    </group>
  );
}

export function Trophy({ kind }: { kind: TrophyKind }) {
  if (kind === "cup") return <Cup />;
  if (kind === "ring") return <Ring />;
  return <FigurativeStandIn />;
}
