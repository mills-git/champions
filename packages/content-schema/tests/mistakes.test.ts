import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadContent } from "../src/load";
import { winGroupSchema } from "../src/schema";
import { validateContent } from "../src/validate";

const fixtures = loadContent(resolve(dirname(fileURLToPath(import.meta.url)), "../fixtures"));

/** Slips a contributor can easily make, each of which needs a message that says what to fix. */
describe("common mistakes", () => {
  const first = fixtures.wins[0]!;

  it("rejects a win listed twice", () => {
    const issues = validateContent({ ...fixtures, wins: [...fixtures.wins, first] });
    expect(issues).toContainEqual({ severity: "error", where: first.id, message: "win listed twice" });
  });

  it("rejects a year in the future", () => {
    const year = new Date().getFullYear() + 2;
    const issues = validateContent({ ...fixtures, wins: [{ ...first, year }, ...fixtures.wins.slice(1)] });
    expect(issues).toContainEqual({ severity: "error", where: first.id, message: `${year} is in the future` });
  });

  it("says to quote a year", () => {
    const parsed = winGroupSchema.safeParse({ honour: "wimbledon", recipient: "someone", editions: [2019] });
    expect(parsed.error?.issues[0]?.message).toContain("in quotes");
  });
});
