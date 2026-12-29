import Link from "next/link";
import { googleConfigured } from "@/lib/auth";
import { SITE_NAME } from "@/lib/site";
import { AccountMenu } from "./AccountMenu";
import styles from "./SiteHeader.module.css";

/**
 * `overlay` lays the header over the homepage hero instead of above the content. A page that's open
 * while the site is private turns off `account`, because the session check is behind the password.
 */
export function SiteHeader({ overlay = false, account = true }: { overlay?: boolean; account?: boolean }) {
  return (
    <header className={overlay ? `${styles.header} ${styles.overlay}` : styles.header}>
      <nav aria-label="Site" className={styles.links}>
        <Link href="/" className={styles.home}>
          {SITE_NAME}
        </Link>
        <Link href="/competitions">Competitions</Link>
        <Link href="/idols">
          <span className={styles.wide}>Sporting </span>Idols
        </Link>
      </nav>
      {account && <AccountMenu googleConfigured={googleConfigured} />}
    </header>
  );
}
