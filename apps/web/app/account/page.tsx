import type { Metadata } from "next";
import Link from "next/link";
import { AgeNote } from "@/components/AgeNote";
import { SignInButton } from "@/components/SignInButton";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { currentUser, googleConfigured } from "@/lib/auth";
import { SITE_NAME } from "@/lib/site";
import { DeleteAccount } from "./DeleteAccount";
import styles from "./account.module.css";

export const metadata: Metadata = { title: `Your account | ${SITE_NAME}`, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const user = await currentUser();
  if (!user) {
    const { deleted } = await searchParams;
    return (
      <>
        <SiteHeader />
        <main className={styles.page}>
          <h1>Your account</h1>
          {deleted === undefined ? (
            <>
              <p>Sign in to manage your account.</p>
              <SignInButton googleConfigured={googleConfigured} className={styles.signIn} />
              <AgeNote />
            </>
          ) : (
            <p role="status">Your account has been deleted.</p>
          )}
        </main>
        <SiteFooter />
      </>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <h1>Your account</h1>
        <p className={styles.muted}>Signed in as {user.email}.</p>
        <p>
          The <Link href="/privacy">privacy notice</Link> says what we store and why.
        </p>

        <section aria-labelledby="download-title">
          <h2 id="download-title">Download your data</h2>
          <p>
            A JSON file of what the site holds about you: your details, sign-ins, follows, Sporting Idol, inbox and
            email settings. The keys that keep you signed in are left out.
          </p>
          <a href="/api/account/export" className={styles.button}>
            Download my data
          </a>
        </section>

        <section aria-labelledby="delete-title">
          <h2 id="delete-title">Delete your account</h2>
          <p>This removes everything the site holds about you:</p>
          <ul>
            <li>your name, email address and link to Google sign-in</li>
            <li>the champions you follow</li>
            <li>your Sporting Idol, and your vote for them</li>
            <li>your inbox and email settings</li>
          </ul>
          <p>It can&apos;t be undone. Signing in with Google again starts a new, empty account.</p>
          <DeleteAccount />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
