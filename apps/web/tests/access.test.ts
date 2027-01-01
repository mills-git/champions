import { describe, expect, it } from "vitest";
import { accessToken, safeEqual, safeNextPath } from "../lib/access";

describe("accessToken", () => {
  it("is a stable 64-character hex hash", async () => {
    const token = await accessToken("hunter2");
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(await accessToken("hunter2")).toBe(token);
  });

  it("differs per password and never contains the password", async () => {
    const a = await accessToken("hunter2");
    const b = await accessToken("hunter3");
    expect(a).not.toBe(b);
    expect(a).not.toContain("hunter2");
  });
});

describe("safeEqual", () => {
  it("matches identical strings", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("", "")).toBe(true);
  });

  it("rejects different strings, including different lengths", () => {
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/players/tom-brady")).toBe("/players/tom-brady");
    expect(safeNextPath("/following?tab=teams")).toBe("/following?tab=teams");
  });

  it("falls back to the home page for anything that could leave the site", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("relative/path")).toBe("/");
    expect(safeNextPath("/\t/evil.example")).toBe("/");
    expect(safeNextPath("/\n/evil.example")).toBe("/");
  });

  it("falls back for non-strings", () => {
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath(42)).toBe("/");
  });
});
