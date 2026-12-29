import { describe, expect, it } from "vitest";
import { canvasLabel, CONTROLS, groupedControls, hintFor, isHelpKey, KEYS, skipsIntro } from "../src/controls";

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
    expect(actions).toEqual(["back", "turn the trophy", "next or previous", "walk away"]);
  });

  it("offers turning and stepping on touch in the close-up", () => {
    const actions = hintFor({ touch: true, inspecting: true }).map((control) => control.short);
    expect(actions).toEqual(["turn the trophy", "next or previous"]);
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

describe("skipping the intro", () => {
  const press = (key: string, held: Partial<Record<"ctrlKey" | "metaKey" | "altKey", boolean>> = {}) =>
    skipsIntro({ key, ctrlKey: false, metaKey: false, altKey: false, ...held });

  it("takes any ordinary key", () => {
    for (const key of ["w", "n", " ", "Enter", "Escape", "ArrowUp", "?", "7"]) expect(press(key)).toBe(true);
  });

  it("leaves shortcuts, focus and lone modifiers to the browser", () => {
    for (const key of ["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "F5", "F12"])
      expect(press(key)).toBe(false);
    expect(press("r", { ctrlKey: true })).toBe(false);
    expect(press("r", { metaKey: true })).toBe(false);
    expect(press("ArrowLeft", { altKey: true })).toBe(false);
  });
});
