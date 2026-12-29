import { chooseIdol, deleteAccount, exportAccount, setDailyDigest, setFollow } from "@champions/db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteMyAccount } from "../app/actions/account";
import { setDigest } from "../app/actions/inbox";
import { setFollowing, setMyIdol } from "../app/actions/profile";
import { GET } from "../app/api/account/export/route";
import { unlock } from "../app/unlock/actions";
import { withinLimit } from "../lib/rate-limit";
import { TOO_MANY_TRIES } from "../lib/rate-limit-message";

vi.mock("@champions/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@champions/db")>()),
  chooseIdol: vi.fn(),
  deleteAccount: vi.fn(),
  exportAccount: vi.fn(),
  setDailyDigest: vi.fn(),
  setFollow: vi.fn(),
}));
vi.mock("../lib/auth", () => ({ currentUser: vi.fn(async () => ({ id: "ana" })) }));
vi.mock("../lib/db", () => ({ getDb: () => "db" }));
vi.mock("../lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/rate-limit")>()),
  withinLimit: vi.fn(),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
  cookies: async () => ({ set: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const REFUSED = { ok: false, reason: "too-many" };

const passwordForm = (password: string) => {
  const form = new FormData();
  form.set("password", password);
  return form;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(withinLimit).mockResolvedValue(false);
  vi.stubEnv("SITE_PASSWORD", "open-sesame");
});

describe("someone over a limit", () => {
  it("is refused every account action, and nothing changes", async () => {
    expect(await setFollowing("ana-champion", true)).toEqual(REFUSED);
    expect(await setMyIdol("ana-champion")).toEqual(REFUSED);
    expect(await setDigest(true)).toEqual(REFUSED);
    expect(await deleteMyAccount()).toEqual(REFUSED);

    for (const write of [setFollow, chooseIdol, setDailyDigest, deleteAccount]) expect(write).not.toHaveBeenCalled();
  });

  it("is told why the download didn't start, and when to come back", async () => {
    const response = await GET();

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("600");
    expect(await response.text()).toBe(TOO_MANY_TRIES);
    expect(exportAccount).not.toHaveBeenCalled();
  });

  it("can't get into the site, even with the right password", async () => {
    expect(await unlock({ failed: false }, passwordForm("open-sesame"))).toEqual({ failed: false, tooMany: true });
    expect(withinLimit).toHaveBeenCalledWith("unlock", "203.0.113.7");
  });
});

describe("the site password when tries can't be counted", () => {
  it("is still checked", async () => {
    vi.mocked(withinLimit).mockRejectedValue(new Error("database is down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await unlock({ failed: false }, passwordForm("wrong"))).toEqual({ failed: true });
  });
});
