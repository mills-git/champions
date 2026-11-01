import { safeNextPath } from "@/lib/access";
import { SITE_NAME } from "@/lib/site";
import { UnlockForm } from "./UnlockForm";
import styles from "./unlock.module.css";

export default async function UnlockPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main className={styles.page}>
      <h1>{SITE_NAME}</h1>
      <p>This site is private.</p>
      <UnlockForm next={safeNextPath(next)} />
    </main>
  );
}
