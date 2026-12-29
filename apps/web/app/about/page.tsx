import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { correctionUrl, takedownUrl } from "@/lib/repo-links";
import { CONTACT_EMAIL, REPO_URL, SITE_NAME } from "@/lib/site";
import styles from "../prose.module.css";

export const metadata: Metadata = {
  title: `About | ${SITE_NAME}`,
  description: `What ${SITE_NAME} is, who makes it and how to report a problem.`,
};

export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>About</h1>
        <p>
          {SITE_NAME} shows the trophies of famous players and teams, each with a 3D cabinet you can walk through. It is
          a non-commercial project, and anyone can help with it <a href={REPO_URL}>on GitHub</a>.
        </p>

        <h2>Unofficial</h2>
        <p>
          {SITE_NAME} is not endorsed by, or connected with, any team, player, competition or governing body. The names
          of trophies, competitions, teams and players, and any trade marks, belong to their owners. They are used only
          to say who won what. The 3D trophies are our own designs, inspired by each trophy and not copies of it.
        </p>

        <h2>Mistakes</h2>
        <p>
          Every fact is listed with its sources. If something is wrong, <a href={correctionUrl()}>report a mistake</a>{" "}
          and include a link that shows the correct fact.
        </p>

        <h2>Takedown requests</h2>
        <p>
          If something here uses your work or your rights and you want it removed, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Use the same address for questions about your
          personal data, which the <Link href="/privacy">privacy notice</Link> explains.
        </p>
        <p>
          You can also <a href={takedownUrl()}>open a takedown request</a> on GitHub. It needs a GitHub account and
          anyone can read it, so leave out personal details.
        </p>

        <p>
          <Link href="/credits">See who is credited for what.</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
