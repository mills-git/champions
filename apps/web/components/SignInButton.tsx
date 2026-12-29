"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Props = {
  googleConfigured: boolean;
  className?: string;
  label?: string;
  /** For when the label alone doesn't say what it applies to. */
  ariaLabel?: string;
};

/** Starts Google sign-in and comes back to the same page afterwards. */
export function SignInButton({ googleConfigured, className, label = "Sign in with Google", ariaLabel }: Props) {
  const [busy, setBusy] = useState(false);
  if (!googleConfigured) {
    return (
      <Link href="/sign-in" className={className} aria-label={ariaLabel}>
        {label}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      aria-label={busy ? undefined : ariaLabel}
      onClick={async () => {
        setBusy(true);
        const { error } = await authClient.signIn.social({
          provider: "google",
          callbackURL: `${location.pathname}${location.search}`,
          errorCallbackURL: "/sign-in",
        });
        // On success the browser is already on its way to Google.
        if (!error) return;
        const reason = error.status === 429 ? "too_many_requests" : (error.code ?? "unknown");
        location.assign(`/sign-in?error=${encodeURIComponent(reason)}`);
      }}
    >
      {busy ? "Opening Google…" : label}
    </button>
  );
}
