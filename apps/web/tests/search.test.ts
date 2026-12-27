import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { siteUrl } from "../lib/site";
import { config } from "../proxy";

beforeEach(() => {
  vi.stubEnv("SITE_PUBLIC", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("SITE_URL", undefined);
  vi.stubEnv("BETTER_AUTH_URL", "https://champions.test/");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the site's address", () => {
  it("prefers SITE_URL, then the sign-in address, then the local one", () => {
    expect(siteUrl({ SITE_URL: "https://a.test", BETTER_AUTH_URL: "https://b.test" })).toBe("https://a.test");
    expect(siteUrl({ BETTER_AUTH_URL: "https://b.test/" })).toBe("https://b.test");
    expect(siteUrl({})).toBe("http://localhost:3100");
  });
});

describe("while the site is private", () => {
  it("tells crawlers to stay out", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("lists no pages, without needing a database", async () => {
    expect(await sitemap()).toEqual([]);
  });

  it("lets crawlers read robots.txt past the password", () => {
    const gated = new RegExp(`^${config.matcher[0]}$`);
    expect(gated.test("/robots.txt")).toBe(false);
    expect(gated.test("/sitemap.xml")).toBe(true);
    expect(gated.test("/players/tom-brady")).toBe(true);
  });
});

describe("once the site is public", () => {
  it("lets crawlers in and points them to the sitemap", () => {
    vi.stubEnv("SITE_PUBLIC", "true");
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/api/" },
      sitemap: "https://champions.test/sitemap.xml",
    });
  });
});
