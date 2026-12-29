import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE, accessToken } from "../lib/access";
import { config, proxy } from "../proxy";

const visit = (cookie?: string) =>
  proxy(
    new NextRequest("https://champions.test/players/tom-brady", {
      headers: cookie ? { cookie: `${ACCESS_COOKIE}=${cookie}` } : {},
    }),
  );

const letThrough = (response: Response) => response.headers.get("x-middleware-next") === "1";

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_PASSWORD", "hunter2");
  vi.stubEnv("SITE_PUBLIC", undefined);
  vi.stubEnv("VERCEL_ENV", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("while the site is private", () => {
  it("sends a visitor to the unlock page, remembering where they were going", async () => {
    const response = await visit();
    expect(response.headers.get("location")).toBe("https://champions.test/unlock?next=%2Fplayers%2Ftom-brady");
  });

  it("lets through a visitor who has the password cookie", async () => {
    expect(letThrough(await visit(await accessToken("hunter2")))).toBe(true);
  });

  it("refuses to serve in production without a password", async () => {
    vi.stubEnv("SITE_PASSWORD", undefined);
    expect((await visit()).status).toBe(503);
  });
});

describe("with SITE_PUBLIC=true", () => {
  beforeEach(() => {
    vi.stubEnv("SITE_PUBLIC", "true");
  });

  it("lets anyone through, with or without a password set", async () => {
    expect(letThrough(await visit())).toBe(true);
    vi.stubEnv("SITE_PASSWORD", undefined);
    expect(letThrough(await visit())).toBe(true);
  });

  it("still gates a preview deployment", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect((await visit()).status).toBe(307);
  });
});

describe("the paths the password covers", () => {
  const covered = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);

  it("leaves out the routes that check their own secret", () => {
    expect(covered("/api/unsubscribe")).toBe(false);
    expect(covered("/api/cron/notifications")).toBe(false);
    expect(covered("/api/revalidate")).toBe(false);
  });

  it("leaves the privacy notice open", () => {
    expect(covered("/privacy")).toBe(false);
  });

  it("includes ordinary pages", () => {
    expect(covered("/players/tom-brady")).toBe(true);
  });
});
