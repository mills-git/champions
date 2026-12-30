import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";

const headerKeys = async () => (await nextConfig.headers!()).flatMap((rule) => rule.headers.map((h) => h.key));

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("response headers", () => {
  it("tell search engines to stay out while the site is private", async () => {
    vi.stubEnv("SITE_PUBLIC", undefined);
    expect(await headerKeys()).toEqual(["X-Robots-Tag", "Cache-Control", "Cache-Control"]);
  });

  it("only cache the models and surfaces once it is public", async () => {
    vi.stubEnv("SITE_PUBLIC", "true");
    vi.stubEnv("VERCEL_ENV", undefined);
    expect(await headerKeys()).toEqual(["Cache-Control", "Cache-Control"]);
  });
});
