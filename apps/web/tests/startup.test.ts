import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register } from "../instrumentation";

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("DATABASE_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("with no database address in production", () => {
  it("loads sign-in, so the site can be built", async () => {
    await expect(import("../lib/auth")).resolves.toBeDefined();
  });

  it("refuses to start a server", () => {
    expect(register).toThrow("DATABASE_URL must be set in production");
  });
});
