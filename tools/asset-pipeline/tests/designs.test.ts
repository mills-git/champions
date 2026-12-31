import { readdirSync } from "node:fs";
import { basename, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadContent } from "@champions/content-schema";
import { designSchema, loadDesigns } from "../src/designs";

const designsDir = fileURLToPath(new URL("../designs", import.meta.url));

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
    expect(loadDesigns(designsDir).length).toBeGreaterThan(30);
  });

  it("files each design under its honour's sport", () => {
    const { honours } = loadContent(fileURLToPath(new URL("../../../content", import.meta.url)));
    const sports = new Map(honours.flatMap((h) => h.designs.map((d) => [d.id, h.sport] as const)));
    const files = readdirSync(designsDir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".yaml"));
    const misfiled = files.filter((file) => dirname(file) !== sports.get(basename(file, ".yaml")));
    expect(misfiled).toEqual([]);
  });
});
