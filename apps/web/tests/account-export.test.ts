import { exportAccount } from "@champions/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../app/api/account/export/route";
import { currentUser } from "../lib/auth";

vi.mock("@champions/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@champions/db")>()),
  exportAccount: vi.fn(async () => ({ user: [{ id: "ana" }] })),
}));
vi.mock("../lib/auth", () => ({ currentUser: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: () => "db" }));
vi.mock("../lib/rate-limit", () => ({ LIMITS: {}, withinLimit: async () => true }));

beforeEach(() => vi.clearAllMocks());

describe("the data download route", () => {
  it("gives nothing to someone who is signed out", async () => {
    vi.mocked(currentUser).mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect(exportAccount).not.toHaveBeenCalled();
  });

  it("sends the signed-in user their own data as an uncached file", async () => {
    vi.mocked(currentUser).mockResolvedValue({ id: "ana" } as Awaited<ReturnType<typeof currentUser>>);

    const response = await GET();

    expect(exportAccount).toHaveBeenCalledWith("db", "ana");
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="champions-my-data.json"');
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ user: [{ id: "ana" }] });
  });
});
