import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { designSchema, loadDesigns } from "../src/designs";

const shield = {
  id: "fixture-shield",
  method: "lathe",
  height: 0.5,
  material: "silver",
  sections: [
    {
      points: [
        [0, 0],
        [0.1, 0],
      ],
    },
  ],
  plates: [
    {
      outline: [
        [-0.2, 0.5],
        [0, 0.1],
        [0.2, 0.5],
      ],
      thickness: 0.03,
    },
  ],
};

describe("trophy designs", () => {
  it("accepts a flat plate and refuses one with no area", () => {
    expect(designSchema.safeParse(shield).success).toBe(true);
    const line = {
      ...shield,
      plates: [
        {
          outline: [
            [0, 0],
            [1, 1],
          ],
          thickness: 0.03,
        },
      ],
    };
    expect(designSchema.safeParse(line).success).toBe(false);
  });

  it("loads every design file", () => {
    expect(loadDesigns(fileURLToPath(new URL("../designs", import.meta.url))).length).toBeGreaterThan(30);
  });
});
