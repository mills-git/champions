import { REPO_URL, siteUrl } from "./site";

/** The profile a page is about, when it is about one. */
export type ProfileRef = { kind: "person" | "team"; slug: string; name: string };

function issueForm(template: string, fields: Record<string, string> = {}): string {
  return `${REPO_URL}/issues/new?${new URLSearchParams({ template, ...fields })}`;
}

export function takedownUrl(): string {
  return issueForm("takedown.yml");
}

/** On a profile the correction form arrives already saying which page it is about. */
export function correctionUrl(profile?: ProfileRef): string {
  if (!profile) return issueForm("correction.yml");
  const path = `/${profile.kind === "person" ? "players" : "teams"}/${profile.slug}`;
  return issueForm("correction.yml", {
    title: `Correction: ${profile.name}`,
    page: `${siteUrl()}${path}`,
  });
}

/** A profile's own file is its wins file, named after it. Player and team records share files by sport. */
export function improveUrl(profile?: ProfileRef): string {
  if (!profile) return `${REPO_URL}/blob/main/CONTRIBUTING.md`;
  return `${REPO_URL}/edit/main/content/wins/${encodeURIComponent(profile.slug)}.yaml`;
}
