"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { signInErrorPath, signInTargets } from "@/lib/sign-in";

type Props = {
  googleConfigured: boolean;
  className?: string;
  label?: string;
  /** For when the label alone doesn't say what it applies to. */
  ariaLabel?: string;
};

/** Starts Google sign-in and comes back to the same page, or from the sign-in page to where the visitor was. */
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
        const targets = signInTargets(location.pathname, location.search);
        const { error } = await authClient.signIn.social({ provider: "google", ...targets });
        // On success the browser is already on its way to Google.
        if (!error) return;
        const reason = error.status === 429 ? "too_many_requests" : (error.code ?? "unknown");
        location.assign(signInErrorPath(targets.errorCallbackURL, reason));
      }}
    >
      {busy ? "Opening Google…" : label}
    </button>
  );
}
