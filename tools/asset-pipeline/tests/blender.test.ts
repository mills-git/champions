import { describe, expect, it } from "vitest";
import { findBlender } from "../src/blender";

const installed = "/opt/blender/blender";
const exists = (path: unknown) => path === installed;

describe("findBlender", () => {
  it("uses BLENDER_PATH when the program is there", () => {
    expect(findBlender({ BLENDER_PATH: installed }, exists)).toBe(installed);
  });

  it("says to set BLENDER_PATH when the default path is empty", () => {
    expect(() => findBlender({}, exists)).toThrow(/default Windows path[\s\S]*set BLENDER_PATH[\s\S]*macOS/);
  });

  it("names the path when BLENDER_PATH points nowhere", () => {
    expect(() => findBlender({ BLENDER_PATH: "blender" }, exists)).toThrow(
      "Blender not found at blender (the path in BLENDER_PATH).",
    );
  });
});
