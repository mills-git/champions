import Link from "next/link";
import { correctionUrl, improveUrl, takedownUrl, type ProfileRef } from "@/lib/repo-links";
import styles from "./SiteFooter.module.css";

/** On every page but the cabinet. A profile passes itself in, so the repository links point at it. */
export function SiteFooter({ profile }: { profile?: ProfileRef }) {
  return (
    <footer className={styles.footer}>
      <nav aria-label="About this site">
        <ul className={styles.links}>
          <li>
            <Link href="/about">About</Link>
          </li>
          <li>
            <Link href="/credits">Credits</Link>
          </li>
          <li>
            <Link href="/privacy">Privacy</Link>
          </li>
          <li>
            <a href={takedownUrl()}>Takedown request</a>
          </li>
          <li>
            <a href={correctionUrl(profile)}>Report a mistake</a>
          </li>
          <li>
            <a href={improveUrl(profile)}>Improve this page</a>
          </li>
        </ul>
      </nav>
      <p>Unofficial. Not endorsed by any team, player or competition.</p>
    </footer>
  );
}
