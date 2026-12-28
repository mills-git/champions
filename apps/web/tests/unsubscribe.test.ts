import { turnOffDigest, unsubscribeUrl } from "@champions/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../app/api/unsubscribe/route";

vi.mock("@champions/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@champions/db")>()),
  turnOffDigest: vi.fn(),
}));
vi.mock("../lib/db", () => ({ getDb: () => "db" }));

const link = unsubscribeUrl("https://champions.test", "ana", "s3cret");
const oneClick = (url: string) =>
  POST(new Request(url, { method: "POST", body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }) }));

beforeEach(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "s3cret");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.mocked(turnOffDigest).mockClear();
});

describe("the unsubscribe route", () => {
  it("only asks when the link is opened", async () => {
    const response = await GET(new Request(link));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<form method="post">');
    expect(turnOffDigest).not.toHaveBeenCalled();
  });

  it("unsubscribes on one POST, without redirecting", async () => {
    expect((await oneClick(link)).status).toBe(200);
    expect(turnOffDigest).toHaveBeenCalledWith("db", "ana");
  });

  it.each([
    ["another user's signature", link.replace("u=ana", "u=ben")],
    ["no signature", "https://champions.test/api/unsubscribe?u=ana"],
    ["nothing at all", "https://champions.test/api/unsubscribe"],
  ])("refuses %s", async (_, url) => {
    expect((await GET(new Request(url))).status).toBe(400);
    expect((await oneClick(url)).status).toBe(400);
    expect(turnOffDigest).not.toHaveBeenCalled();
  });

  it("refuses every link when there's no secret to check it with", async () => {
    vi.stubEnv("BETTER_AUTH_SECRET", undefined);
    expect((await oneClick(link)).status).toBe(400);
    expect(turnOffDigest).not.toHaveBeenCalled();
  });
});
