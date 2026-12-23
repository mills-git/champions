import { describe, expect, it } from "vitest";
import { defaultWin, type ExhibitWin } from "../src/wins";

const video = { youtubeId: "abcdefghijk", title: "Final", channel: "Official" };
const win = (label: string, highlights: ExhibitWin["highlights"] = []): ExhibitWin => ({
  winId: label,
  honourId: "cup",
  label,
  nameAtTime: "Cup",
  endOn: null,
  result: "winner",
  status: "valid",
  note: null,
  through: null,
  players: [],
  highlights,
});

describe("defaultWin", () => {
  it("opens on the latest year with a video", () => {
    expect(defaultWin([win("2001", [video]), win("2002", [video]), win("2003")])?.label).toBe("2002");
  });

  it("opens on the latest year when none has a video", () => {
    expect(defaultWin([win("2001"), win("2002")])?.label).toBe("2002");
  });

  it("has nothing to open for an empty stand", () => {
    expect(defaultWin([])).toBeUndefined();
  });
});
