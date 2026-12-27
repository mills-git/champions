import { revalidatePath } from "next/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/revalidate/route";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const call = (authorization?: string) =>
  POST(
    new Request("https://champions.test/api/revalidate", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    }),
  );

beforeEach(() => {
  vi.stubEnv("REVALIDATE_SECRET", "s3cret");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.mocked(revalidatePath).mockClear();
});

describe("the revalidate route", () => {
  it("clears every cached page for the right secret", async () => {
    expect((await call("Bearer s3cret")).status).toBe(200);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it.each([undefined, "s3cret", "Bearer wrong!"])("refuses %s", async (authorization) => {
    expect((await call(authorization)).status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("does nothing until a secret is set", async () => {
    vi.stubEnv("REVALIDATE_SECRET", undefined);
    expect((await call("Bearer undefined")).status).toBe(503);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
