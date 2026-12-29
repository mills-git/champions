import type { Metadata } from "next";
import Link from "next/link";
import { getPortraitCredits } from "@champions/db";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getDb } from "@/lib/db";
import { REPO_URL, SITE_NAME } from "@/lib/site";
import styles from "../prose.module.css";

export const metadata: Metadata = {
  title: `Credits | ${SITE_NAME}`,
  description: "Who made the photos, models, flags and content, and the licences they are shared under.",
};

// Lists the portraits in the database, and a build never needs one.
export const dynamic = "force-dynamic";

const CC_BY_SA = "https://creativecommons.org/licenses/by-sa/4.0/";

export default async function CreditsPage() {
  const portraits = await getPortraitCredits(getDb());
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Credits</h1>

        <h2>Content and trophy models</h2>
        <p>
          The content and the 3D trophy models, with the pictures made from them, are by {SITE_NAME} contributors and
          shared under <a href={CC_BY_SA}>CC BY-SA 4.0</a>. The facts themselves, such as who won a competition and
          when, belong to nobody. The sources for them are listed on each page.
        </p>

        <h2>Code</h2>
        <p>
          The code is shared under the <a href={`${REPO_URL}/blob/main/LICENSE`}>MIT licence</a>.{" "}
          <a href={`${REPO_URL}/blob/main/NOTICE.md`}>NOTICE.md</a> says which licence covers what.
        </p>

        <h2>Photos</h2>
        <p>The photos come from Wikimedia Commons and keep their own licences. The site crops and resizes them.</p>
        <ul>
          {portraits.map((portrait) => (
            <li key={portrait.personId}>
              {portrait.featured ? <Link href={`/players/${portrait.personId}`}>{portrait.name}</Link> : portrait.name}:{" "}
              <a href={portrait.sourceUrl}>{portrait.author}</a>, <a href={portrait.licenceUrl}>{portrait.licence}</a>
            </li>
          ))}
        </ul>

        <h2>Flags</h2>
        <p>
          The country flags are from <a href="https://github.com/lipis/flag-icons">flag-icons</a>, under the MIT
          licence.
        </p>

        <h2>Videos</h2>
        <p>Highlight videos are played from YouTube. They, their titles and channel names belong to their owners.</p>
      </main>
      <SiteFooter />
    </>
  );
}
