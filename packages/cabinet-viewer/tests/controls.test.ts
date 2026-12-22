import { describe, expect, it } from "vitest";
import { canvasLabel, CONTROLS, groupedControls, hintFor, isHelpKey, KEYS } from "../src/controls";

describe("controls", () => {
  it("documents every key the viewer binds", () => {
    const documented = new Set(CONTROLS.flatMap((control) => control.codes ?? []));
    for (const code of Object.values(KEYS)) expect(documented).toContain(code);
  });

  it("shows the walking hints on a keyboard", () => {
    const actions = hintFor({ touch: false, inspecting: false }).map((control) => control.short);
    expect(actions).toEqual([
      "walk",
      "hold to run",
      "jump",
      "drag to look",
      "next or previous trophy",
      "list",
      "rooms",
      "look closer",
      "all controls",
    ]);
  });

  it("swaps to the close-up hints while inspecting", () => {
    const actions = hintFor({ touch: false, inspecting: true }).map((control) => control.short);
    expect(actions).toEqual(["back", "walk away"]);
  });

  it("describes touch with thumbs, not keys", () => {
    const keys = hintFor({ touch: true, inspecting: false }).flatMap((control) => control.keys);
    expect(keys).toEqual(["Left thumb", "Right thumb"]);
  });

  it("groups the panel by what the controls do", () => {
    const groups = groupedControls(false).map(({ group }) => group);
    expect(groups).toEqual(["Move", "Look", "Trophies", "Close-up", "Help"]);
  });

  it("builds the screen reader label from the same list", () => {
    const label = canvasLabel("Ada");
    expect(label).toContain("Ada's trophy cabinet");
    expect(label).toContain("N or B: Jump to the next or previous trophy");
  });

  it("opens help with H or a question mark", () => {
    expect(isHelpKey({ code: "KeyH", key: "h" })).toBe(true);
    expect(isHelpKey({ code: "Slash", key: "?" })).toBe(true);
    expect(isHelpKey({ code: "KeyN", key: "n" })).toBe(false);
  });
});
