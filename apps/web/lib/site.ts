// Working title. Keep the name here so a rename touches one line.
export const SITE_NAME = "Champions";

export const SITE_DESCRIPTION =
  "The trophies of famous players and teams, each with a 3D trophy cabinet you can walk through.";

/** The address links are built from, in the same order as the digest emails use. */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  return (env.SITE_URL || env.BETTER_AUTH_URL || "http://localhost:3100").replace(/\/$/, "");
}

export const REPO_URL = "https://github.com/mills-git/champions";

/** The private way to reach the maintainers. The takedown issue form names it too. */
export const CONTACT_EMAIL = "contact@championscabinet.com";
