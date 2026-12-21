import type { Document, Scene } from "@gltf-transform/core";
import { getBounds } from "@gltf-transform/functions";
import { validateBytes } from "gltf-validator";
import { MODEL_TRIANGLE_LIMITS } from "@champions/cabinet-layout";

export const ALLOWED_MATERIALS = ["gold", "silver", "enamel"];
const MAX_TEXTURE_SIZE = 1024;
const MAX_MATERIALS = 3;
const HEIGHT_TOLERANCE = 0.01;
const CENTRE_TOLERANCE = 0.01;

export const BUDGETS = {
  lod0: { triangles: MODEL_TRIANGLE_LIMITS.lod0, bytes: 400 * 1024 },
  lod1: { triangles: MODEL_TRIANGLE_LIMITS.lod1, bytes: 120 * 1024 },
} as const;

export type Lod = keyof typeof BUDGETS;

export function countTriangles(document: Document): number {
  let triangles = 0;
  for (const mesh of document.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const indices = primitive.getIndices();
      const vertices = indices ? indices.getCount() : (primitive.getAttribute("POSITION")?.getCount() ?? 0);
      triangles += vertices / 3;
    }
  }
  return triangles;
}

/** Returns one readable problem per failed rule. An empty list means the file passes. */
export function checkDocument(document: Document, options: { lod: Lod; height: number; bytes: number }): string[] {
  const problems: string[] = [];
  const root = document.getRoot();
  const budget = BUDGETS[options.lod];

  const triangles = countTriangles(document);
  if (triangles === 0) problems.push("has no triangles");
  if (triangles > budget.triangles) problems.push(`${triangles} triangles exceeds ${budget.triangles}`);
  if (options.bytes > budget.bytes) problems.push(`${options.bytes} bytes exceeds ${budget.bytes}`);

  const materials = root.listMaterials();
  if (materials.length === 0) problems.push("has no materials");
  if (materials.length > MAX_MATERIALS) problems.push(`${materials.length} materials exceeds ${MAX_MATERIALS}`);
  for (const material of materials) {
    if (!ALLOWED_MATERIALS.includes(material.getName())) {
      problems.push(`material "${material.getName()}" is not in the shared library`);
    }
  }

  for (const texture of root.listTextures()) {
    const size = texture.getSize();
    if (size && Math.max(...size) > MAX_TEXTURE_SIZE)
      problems.push(`texture ${size.join("x")} exceeds ${MAX_TEXTURE_SIZE}`);
  }

  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  if (!scene) {
    problems.push("has no scene");
    return problems;
  }
  if (root.listCameras().length > 0) problems.push("contains a camera");
  if (root.listAnimations().length > 0) problems.push("contains an animation");

  const { min, max } = getBounds(scene);
  const height = max[1] - min[1];
  const heightError = Math.abs(height - options.height) / options.height;
  if (heightError > HEIGHT_TOLERANCE) {
    problems.push(`height ${height.toFixed(3)}m is not within 1% of ${options.height}m`);
  }
  const limit = options.height * CENTRE_TOLERANCE;
  if (Math.abs(min[1]) > limit) problems.push(`base sits at y=${min[1].toFixed(3)}, not on the ground`);
  const centre = baseCentre(scene, min[1], height);
  for (const [axis, index] of [
    ["x", 0],
    ["z", 2],
  ] as const) {
    if (Math.abs(centre[index]!) > limit) problems.push(`not centred on ${axis}: ${centre[index]!.toFixed(3)}`);
  }
  return problems;
}

/** How far up the trophy counts as its base when checking it sits centred. */
const BASE_BAND = 0.05;

/**
 * The middle of the trophy's footprint. The base is what stands on the plinth, and it stays
 * centred even when the shape above it isn't symmetric, like a jug with one handle.
 */
function baseCentre(scene: Scene, bottom: number, height: number): [number, number, number] {
  const ceiling = bottom + height * BASE_BAND;
  let sum: [number, number, number] = [0, 0, 0];
  let count = 0;
  scene.traverse((node) => {
    const mesh = node.getMesh();
    if (!mesh) return;
    const m = node.getWorldMatrix();
    for (const primitive of mesh.listPrimitives()) {
      const position = primitive.getAttribute("POSITION");
      if (!position) continue;
      const element: [number, number, number] = [0, 0, 0];
      for (let i = 0; i < position.getCount(); i++) {
        position.getElement(i, element);
        const x = m[0] * element[0] + m[4] * element[1] + m[8] * element[2] + m[12];
        const y = m[1] * element[0] + m[5] * element[1] + m[9] * element[2] + m[13];
        const z = m[2] * element[0] + m[6] * element[1] + m[10] * element[2] + m[14];
        if (y > ceiling) continue;
        sum = [sum[0] + x, sum[1] + y, sum[2] + z];
        count += 1;
      }
    }
  });
  return count > 0 ? [sum[0] / count, sum[1] / count, sum[2] / count] : sum;
}

export async function validateGlb(bytes: Uint8Array): Promise<string[]> {
  const report = await validateBytes(bytes);
  return report.issues.messages
    .filter((message) => message.severity === 0)
    .map((message) => `glTF validator: ${message.code} at ${message.pointer}`);
}
