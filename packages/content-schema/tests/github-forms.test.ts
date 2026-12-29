import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

interface Field {
  id?: string;
  type: string;
  attributes: { options?: string[] };
  validations?: { required?: boolean };
}

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (file: string) => parse(readFileSync(join(repo, file), "utf8"));
const field = (form: string, id: string): Field | undefined =>
  (read(`.github/ISSUE_TEMPLATE/${form}.yml`).body as Field[]).find((f) => f.id === id);

describe("the GitHub issue forms", () => {
  it.each(["missing-win", "correction", "new-champion"])("%s requires a link to a source", (form) => {
    expect(field(form, "source")).toMatchObject({ type: "input", validations: { required: true } });
  });

  it.each(["missing-win", "new-champion"])("%s offers every sport", (form) => {
    const sports: { id: string; name: string; parent?: string }[] = read("content/sports.yaml").sports;
    // A sport with its own sub-sports, such as rugby, is only a grouping.
    const leaves = sports.filter((sport) => !sports.some((other) => other.parent === sport.id));
    expect(field(form, "sport")?.attributes.options).toEqual([...leaves.map((s) => s.name), "Another sport"]);
  });
});
