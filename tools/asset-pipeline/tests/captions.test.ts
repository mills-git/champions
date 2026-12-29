import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { loadContent, type TrophyAsset } from "@champions/content-schema";
import { captionModels } from "../src/captions";

const content = {
  sports: [{ id: "tennis", name: "Tennis" }],
  honours: [
    {
      id: "atp-finals",
      sport: "tennis",
      names: [
        { name: "Tennis Masters Cup", toYear: 2008 },
        { name: "ATP Finals", fromYear: 2017 },
      ],
      designs: [{ id: "atp-finals-person", name: "Silver bowl on a column" }],
    },
  ],
} as unknown as Parameters<typeof captionModels>[1];

const asset = (design: string) => ({ design, status: "draft" }) as TrophyAsset;

describe("captionModels", () => {
  it("gives the competition's current name, the design, the sport, and the id and status", () => {
    expect(captionModels([asset("atp-finals-person")], content)[0]?.lines).toEqual([
      "ATP Finals",
      "Silver bowl on a column",
      "Tennis",
      "atp-finals-person · draft",
    ]);
  });

  it("refuses a model with no design in the content", () => {
    expect(() => captionModels([asset("missing")], content)).toThrow("missing has no matching trophy design");
  });

  it("captions every committed model", () => {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
    const manifest = readFileSync(join(root, "content/assets/trophies.yaml"), "utf8");
    const { assets } = parse(manifest) as { assets: TrophyAsset[] };
    expect(captionModels(assets, loadContent(join(root, "content")))).toHaveLength(assets.length);
  });
});
