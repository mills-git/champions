import { describe, expect, it } from "vitest";
import { isSitePublic } from "../lib/site-access";

describe("isSitePublic", () => {
  it("is private unless SITE_PUBLIC is exactly true", () => {
    for (const value of [undefined, "", "false", "TRUE", "1", " true"]) {
      expect(isSitePublic({ SITE_PUBLIC: value })).toBe(false);
    }
  });

  it("opens in production on Vercel, and away from Vercel", () => {
    expect(isSitePublic({ SITE_PUBLIC: "true" })).toBe(true);
    expect(isSitePublic({ SITE_PUBLIC: "true", VERCEL_ENV: "production" })).toBe(true);
  });

  it("keeps preview and development deployments private", () => {
    expect(isSitePublic({ SITE_PUBLIC: "true", VERCEL_ENV: "preview" })).toBe(false);
    expect(isSitePublic({ SITE_PUBLIC: "true", VERCEL_ENV: "development" })).toBe(false);
  });
});
