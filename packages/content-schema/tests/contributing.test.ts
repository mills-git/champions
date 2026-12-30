import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { compareWarnings } from "../src/allowance";
import { loadAllowedWarnings, loadContent, type Content } from "../src/load";
import { validateContent } from "../src/validate";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const guide = readFileSync(join(repo, "CONTRIBUTING.md"), "utf8").replaceAll("\r\n", "\n");

/** A YAML block marked with the file a reader is told to add it to. */
const examples = [...guide.matchAll(/<!-- example: content\/(\S+) -->\n\n```yaml\n([\s\S]*?)```/g)].map(
  ([, file, yaml]) => ({ file: file!, yaml: yaml! }),
);

describe("the content skill", () => {
  const folder = join(repo, ".claude/skills/add-content");
  const skill = readFileSync(join(folder, "SKILL.md"), "utf8");

  it("links and names only files that exist", () => {
    const linked = [...skill.matchAll(/\]\(([^)#]+)/g)].map(([, path]) => resolve(folder, path!));
    const named = [...skill.matchAll(/`((?:content|\.github)\/[^`]*)`/g)].map(([, path]) => join(repo, path!));
    expect(linked.length).toBeGreaterThan(0);
    expect(named.length).toBeGreaterThan(0);
    expect([...linked, ...named].filter((path) => !existsSync(path))).toEqual([]);
  });
});

describe("the contributing guide's worked examples", () => {
  const root = mkdtempSync(join(tmpdir(), "champions-guide-"));
  let content: Content;

  beforeAll(() => {
    cpSync(join(repo, "content"), root, { recursive: true });
    for (const { file, yaml } of examples) {
      const path = join(root, file);
      const current = existsSync(path) ? readFileSync(path, "utf8") : "";
      // Someone following the guide already has the block in their copy, and then runs these tests.
      if (current.includes(yaml)) continue;
      if (current) expect(current.endsWith("\n"), file).toBe(true);
      appendFileSync(path, yaml);
    }
    content = loadContent(root);
  });

  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("adds a champion and then a second win", () => {
    expect(examples.map((e) => e.file)).toEqual([
      "sources/tennis.yaml",
      "people/tennis.yaml",
      "wins/alex-example.yaml",
      "wins/alex-example.yaml",
    ]);
    expect(content.wins.filter((w) => w.recipient === "alex-example")).toHaveLength(2);
  });

  it("passes the content check", () => {
    const issues = validateContent(content);
    expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(compareWarnings(issues, loadAllowedWarnings(root))).toEqual({ added: [], stale: [] });
  });

  it("dates the latest win, as the tests on real content require", () => {
    const latest = content.wins.find((w) => w.id === "alex-example:wimbledon:2019");
    expect(latest?.endOn).toBeDefined();
  });
});
