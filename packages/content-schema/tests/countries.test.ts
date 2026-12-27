import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { FLAG_CODES } from "../src/countries";

const flagIcons = dirname(createRequire(import.meta.url).resolve("flag-icons/package.json"));
const supported: { code: string; iso: boolean }[] = JSON.parse(readFileSync(join(flagIcons, "country.json"), "utf8"));
const codes: string[] = Object.values(FLAG_CODES);

describe("flag codes", () => {
  it("cover every country and UK nation that flag-icons has, once", () => {
    const beyondIso = ["gb-eng", "gb-nir", "gb-sct", "gb-wls", "xk"];
    const expected = supported.filter((c) => c.iso || beyondIso.includes(c.code)).map((c) => c.code);
    expect([...codes].sort()).toEqual(expected.sort());
  });

  it("each have a flag to show", () => {
    expect(codes.filter((code) => !existsSync(join(flagIcons, "flags", "4x3", `${code}.svg`)))).toEqual([]);
  });
});
