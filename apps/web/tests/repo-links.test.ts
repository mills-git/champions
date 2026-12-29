import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { correctionUrl, improveUrl, takedownUrl, type ProfileRef } from "../lib/repo-links";
import { CONTACT_EMAIL, REPO_URL } from "../lib/site";

const player: ProfileRef = { kind: "person", slug: "messi", name: "Lionel Messi" };
const team: ProfileRef = { kind: "team", slug: "real-madrid", name: "Real Madrid" };

describe("repo links", () => {
  it("edits the profile's own wins file", () => {
    expect(improveUrl(player)).toBe(`${REPO_URL}/edit/main/content/wins/messi.yaml`);
    expect(improveUrl(team)).toBe(`${REPO_URL}/edit/main/content/wins/real-madrid.yaml`);
  });

  it("points other pages at the contributing guide", () => {
    expect(improveUrl()).toBe(`${REPO_URL}/blob/main/CONTRIBUTING.md`);
  });

  it("fills in the correction form on a profile", () => {
    const fields = new URL(correctionUrl(team)).searchParams;
    expect(fields.get("title")).toBe("Correction: Real Madrid");
    expect(fields.get("page")).toMatch(/\/teams\/real-madrid$/);
    expect(new URL(correctionUrl(player)).searchParams.get("page")).toMatch(/\/players\/messi$/);
    expect([...new URL(correctionUrl()).searchParams.keys()]).toEqual(["template"]);
  });

  it("gives the same private address on the takedown form as on the site", () => {
    const form = new URL("../../../.github/ISSUE_TEMPLATE/takedown.yml", import.meta.url);
    expect(readFileSync(form, "utf8")).toContain(CONTACT_EMAIL);
  });

  it("only names issue forms that exist", () => {
    for (const url of [correctionUrl(player), correctionUrl(), takedownUrl()]) {
      const template = new URL(url).searchParams.get("template");
      const file = fileURLToPath(new URL(`../../../.github/ISSUE_TEMPLATE/${template}`, import.meta.url));
      expect(existsSync(file), template ?? "no template").toBe(true);
    }
  });
});
