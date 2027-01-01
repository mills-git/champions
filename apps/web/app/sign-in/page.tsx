import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AgeNote } from "@/components/AgeNote";
import { SignInButton } from "@/components/SignInButton";
import { currentUser, googleConfigured } from "@/lib/auth";
import { TOO_MANY_TRIES } from "@/lib/rate-limit-message";
import { returnPath } from "@/lib/sign-in";
import { SITE_NAME } from "@/lib/site";
import { SiteFooter } from "@/components/SiteFooter";
import styles from "./sign-in.module.css";

export const metadata: Metadata = { title: `Sign in | ${SITE_NAME}`, robots: { index: false } };

const MESSAGES: Record<string, string> = {
  access_denied: "Sign-in was cancelled.",
  too_many_requests: TOO_MANY_TRIES,
  state_mismatch: "Sign-in took too long or was opened in another tab. Please try again.",
  please_restart_the_process: "Sign-in took too long or was opened in another tab. Please try again.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  // Someone already signed in has nothing to do here, and any error in the address is out of date.
  if (googleConfigured && (await currentUser())) redirect(returnPath(next));
  const message = error ? (MESSAGES[error.toLowerCase()] ?? `Sign-in didn't work (${error}). Please try again.`) : null;

  return (
    <>
      <main className={styles.page}>
        <h1>Sign in</h1>
        <p>Sign in to choose your Sporting Idol.</p>
        {message && <p role="alert">{message}</p>}
        {googleConfigured ? (
          <>
            <SignInButton googleConfigured className={styles.button} />
            <AgeNote />
          </>
        ) : (
          <p role="status">Google sign-in isn't set up yet. The steps are in docs/google-sign-in.md.</p>
        )}
        <p>
          <Link href="/">Back to the champions</Link>
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
