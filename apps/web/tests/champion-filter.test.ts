import { describe, expect, it } from "vitest";
import { filterChampions, parseKind } from "../lib/champion-filter";

const champions = [
  { id: "a", kind: "person" as const, displayName: "Beyoncé Fixture", sportId: "tennis", sportName: "Tennis" },
  { id: "b", kind: "person" as const, displayName: "Lionel Fixture", sportId: "football", sportName: "Football" },
  { id: "c", kind: "team" as const, displayName: "Fixture Football Club", sportId: "football", sportName: "Football" },
];

const ids = (list: { id: string }[]) => list.map((c) => c.id);

describe("filterChampions", () => {
  it("returns everyone, in order, when nothing is set", () => {
    expect(ids(filterChampions(champions, {}))).toEqual(["a", "b", "c"]);
    expect(ids(filterChampions(champions, { q: "   " }))).toEqual(["a", "b", "c"]);
  });

  it("matches names ignoring case and accents", () => {
    expect(ids(filterChampions(champions, { q: "BEYONCE" }))).toEqual(["a"]);
    expect(ids(filterChampions(champions, { q: "beyoncé" }))).toEqual(["a"]);
  });

  it("matches partial words and the sport name", () => {
    expect(ids(filterChampions(champions, { q: "lion" }))).toEqual(["b"]);
    expect(ids(filterChampions(champions, { q: "tenn" }))).toEqual(["a"]);
  });

  it("needs every word to match, in any order", () => {
    expect(ids(filterChampions(champions, { q: "football lionel" }))).toEqual(["b"]);
    expect(filterChampions(champions, { q: "lionel tennis" })).toEqual([]);
  });

  it("filters by players and teams", () => {
    expect(ids(filterChampions(champions, { kind: "player" }))).toEqual(["a", "b"]);
    expect(ids(filterChampions(champions, { kind: "team" }))).toEqual(["c"]);
  });

  it("ignores an unknown type", () => {
    expect(filterChampions(champions, { kind: "robot" })).toHaveLength(3);
  });

  it("combines type, sport and search", () => {
    expect(ids(filterChampions(champions, { kind: "player", sport: "football", q: "fixture" }))).toEqual(["b"]);
    expect(filterChampions(champions, { kind: "team", sport: "tennis" })).toEqual([]);
  });
});

describe("parseKind", () => {
  it("accepts only player and team", () => {
    expect(parseKind("player")).toBe("player");
    expect(parseKind("team")).toBe("team");
    expect(parseKind("person")).toBeUndefined();
    expect(parseKind(undefined)).toBeUndefined();
  });
});
