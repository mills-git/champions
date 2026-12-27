import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compareWarnings } from "../src/allowance";
import { loadAllowedWarnings, loadContent } from "../src/load";
import { validateContent, type Issue } from "../src/validate";

const fixtureRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../fixtures");
const fixtures = loadContent(fixtureRoot);

describe("uncited sources", () => {
  const source = { ...fixtures.sources[0]!, id: "fixture-extra" };
  const content = { ...fixtures, sources: [...fixtures.sources, source] };
  const cite = { source: source.id, role: "primary" as const };
  const warning = { severity: "warning", where: source.id, message: "source that nothing cites" };

  it("warns about a source nothing cites", () => {
    expect(validateContent(content)).toEqual([warning]);
  });

  it("counts a total's citation", () => {
    const total = { who: fixtures.wins[0]!.recipient, counting: "direct" as const, count: 0, source: source.id };
    expect(validateContent({ ...content, totals: [...content.totals, total] })).not.toContainEqual(warning);
  });

  it("counts an edition date's citation", () => {
    const { editionId, honour, label, year } = fixtures.wins[0]!;
    const dated = { editionId, honour, label, endOn: `${year}-06-01`, sources: [cite] };
    expect(validateContent({ ...content, editionDates: [dated] })).not.toContainEqual(warning);
  });
});

describe("allowed warnings", () => {
  const issue = (severity: Issue["severity"], where: string): Issue => ({ severity, where, message: "odd" });

  it("reports warnings that aren't allowed, and allowed lines that no longer happen", () => {
    const issues = [issue("warning", "known"), issue("warning", "fresh"), issue("error", "broken")];
    expect(compareWarnings(issues, ["known: odd", "gone: odd"])).toEqual({
      added: ["fresh: odd"],
      stale: ["gone: odd"],
    });
  });

  it("allows nothing without a file", () => {
    expect(loadAllowedWarnings(fixtureRoot)).toEqual([]);
  });
});
