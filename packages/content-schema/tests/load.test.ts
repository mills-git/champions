import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ContentLoadError, loadContent, type FileError } from "../src/load";
import { annotation } from "../src/report";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "champions-content-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function write(file: string, text: string) {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
}

function loadErrors(): FileError[] {
  try {
    loadContent(root);
  } catch (error) {
    if (error instanceof ContentLoadError) return error.errors;
    throw error;
  }
  return [];
}

const wins = (editions: string) => `wins:
  - honour: ballon-dor
    recipient: someone
    editions:
${editions}
`;

describe("loadContent errors", () => {
  it("reports every broken file, each with its line", () => {
    write("sports.yaml", "sports:\n  - id: football\n    name: Football\n  - id: Not A Slug\n    name: Tennis\n");
    write("wins/someone.yaml", wins(`      - "2009"\n      - Spring 2020`));

    expect(loadErrors()).toEqual([
      { file: "sports.yaml", line: 4, message: "sports.1.id: must be a kebab-case slug" },
      { file: "wins/someone.yaml", line: 6, message: expect.stringContaining("wins.0.editions.1: ") },
    ]);
  });

  it("reports a YAML syntax error alongside a schema error", () => {
    write("people/a.yaml", 'people:\n  - id: "unclosed\n');
    write("teams/b.yaml", "teams: nope\n");

    const errors = loadErrors();
    expect(errors.map((e) => e.file)).toEqual(["people/a.yaml", "teams/b.yaml"]);
    expect(errors[0]!.line).toBeGreaterThan(1);
    expect(errors[0]!.message).not.toContain("\n");
  });

  it("points at the parent when a field is missing", () => {
    write("sports.yaml", "sports:\n  - id: football\n");

    expect(loadErrors()).toEqual([{ file: "sports.yaml", line: 2, message: expect.stringContaining("sports.0.name") }]);
  });

  it("says what is wrong with an edition, not just that it is invalid", () => {
    write("wins/someone.yaml", wins(`      - label: "2009"\n        endOn: soon\n      - Spring 2020`));

    const [detail, label] = loadErrors();
    expect(detail).toMatchObject({ line: 6, message: expect.stringContaining("wins.0.editions.0.endOn: ") });
    expect(label!.message).toContain('like "2009" or "2004-05"');
  });

  it("names every error in its message, for sync and the asset tool", () => {
    write("sports.yaml", "sports: nope\n");
    write("teams/b.yaml", "teams: nope\n");

    expect(() => loadContent(root)).toThrow(/sports\.yaml:1: [\s\S]*teams\/b\.yaml:1: /);
  });
});

describe("annotation", () => {
  it("escapes what GitHub would read as syntax", () => {
    expect(annotation({ file: "content/a,b:c.yaml", line: 3, message: "100% wrong:\nsee, here" })).toBe(
      "::error file=content/a%2Cb%3Ac.yaml,line=3::100%25 wrong:%0Asee, here",
    );
  });

  it("can stand without a file", () => {
    expect(annotation({ message: "djokovic: unknown source" })).toBe("::error::djokovic: unknown source");
  });
});
