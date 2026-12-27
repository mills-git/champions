import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/access";
import { SITE_NAME } from "@/lib/site";
import { isSitePublic } from "@/lib/site-access";
import { UnlockForm } from "./UnlockForm";
import styles from "./unlock.module.css";

export const metadata: Metadata = { robots: { index: false } };

export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // An old bookmark shouldn't ask for a password on an open site.
  if (isSitePublic()) redirect(safeNextPath(next));

  return (
    <main className={styles.page}>
      <h1>{SITE_NAME}</h1>
      <p>This site is private.</p>
      <UnlockForm next={safeNextPath(next)} />
    </main>
  );
}
