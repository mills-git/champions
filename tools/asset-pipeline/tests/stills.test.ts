import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { trophyStillKey } from "@champions/cabinet-layout";
import type { TrophyAsset } from "@champions/content-schema";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const manifest = readFileSync(join(root, "content/assets/trophies.yaml"), "utf8");
const { assets } = parse(manifest) as { assets: TrophyAsset[] };

describe("trophy stills", () => {
  it("has a still image committed for every model", () => {
    const missing = assets.filter((a) => !existsSync(join(root, "apps/web/public", trophyStillKey(a.lod0.key))));
    expect(missing.map((a) => a.design)).toEqual([]);
  });
});
