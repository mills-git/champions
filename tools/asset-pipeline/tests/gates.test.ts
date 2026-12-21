import { Accessor, Document, Primitive } from "@gltf-transform/core";
import { describe, expect, it } from "vitest";
import { checkDocument, countTriangles } from "../src/gates";

const HEIGHT = 0.5;

/** One triangle standing on the origin, as tall as `top`. */
function trophy({
  top = HEIGHT,
  offsetX = 0,
  base = 0,
  material = "gold",
}: { top?: number; offsetX?: number; base?: number; material?: string } = {}) {
  const document = new Document();
  const buffer = document.createBuffer();
  const position = document
    .createAccessor()
    .setBuffer(buffer)
    .setType(Accessor.Type.VEC3!)
    .setArray(
      new Float32Array([offsetX - 0.1, base, -0.1, offsetX + 0.1, base, 0.1, offsetX, top, 0.1, offsetX, top, -0.1]),
    );
  const indices = document
    .createAccessor()
    .setBuffer(buffer)
    .setArray(new Uint16Array([0, 1, 2, 0, 2, 3]));
  const primitive = document
    .createPrimitive()
    .setMode(Primitive.Mode.TRIANGLES!)
    .setAttribute("POSITION", position)
    .setIndices(indices)
    .setMaterial(document.createMaterial(material));
  const mesh = document.createMesh("trophy").addPrimitive(primitive);
  const scene = document.createScene().addChild(document.createNode().setMesh(mesh));
  document.getRoot().setDefaultScene(scene);
  return document;
}

const check = (document: Document, bytes = 1000) => checkDocument(document, { lod: "lod0", height: HEIGHT, bytes });

describe("checkDocument", () => {
  it("passes a conforming trophy", () => {
    expect(check(trophy())).toEqual([]);
  });

  it("counts triangles", () => {
    expect(countTriangles(trophy())).toBe(2);
  });

  it("rejects the wrong height", () => {
    expect(check(trophy({ top: 0.6 })).join()).toContain("height");
  });

  it("accepts a height inside 1%", () => {
    expect(check(trophy({ top: HEIGHT * 1.009 }))).toEqual([]);
  });

  it("rejects a trophy not centred", () => {
    expect(check(trophy({ offsetX: 0.1 })).join()).toContain("not centred on x");
  });

  it("accepts a trophy whose shape is off-centre above a centred base", () => {
    // A centred base with a heavy handle on one side, like a jug.
    const document = trophy();
    const buffer = document.getRoot().listBuffers()[0]!;
    const handle = document
      .createAccessor()
      .setBuffer(buffer)
      .setType(Accessor.Type.VEC3!)
      .setArray(new Float32Array([0.2, 0.3, 0, 0.3, 0.3, 0, 0.3, 0.45, 0]));
    const primitive = document
      .createPrimitive()
      .setAttribute("POSITION", handle)
      .setMaterial(document.getRoot().listMaterials()[0]!);
    document.getRoot().listMeshes()[0]!.addPrimitive(primitive);
    expect(check(document)).toEqual([]);
  });

  it("rejects a trophy floating above the ground", () => {
    expect(check(trophy({ base: 0.1, top: HEIGHT + 0.1 })).join()).toContain("not on the ground");
  });

  it("rejects a material outside the shared library", () => {
    expect(check(trophy({ material: "chrome" })).join()).toContain("shared library");
  });

  it("rejects an oversized file", () => {
    expect(check(trophy(), 500 * 1024).join()).toContain("bytes exceeds");
  });

  it("rejects a camera", () => {
    const document = trophy();
    document.createCamera("sneaky");
    expect(check(document).join()).toContain("camera");
  });
});
