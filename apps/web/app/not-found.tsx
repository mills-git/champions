import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SITE_NAME } from "@/lib/site";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: `Page not found | ${SITE_NAME}` };

/** Covers unmatched addresses and every `notFound()` call. Sent with every route, so it stays light. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Out of bounds</h1>
        <p>We couldn&apos;t find that page. It may have moved, or the address may be mistyped.</p>
        <Link href="/" className={styles.home}>
          Return home
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
