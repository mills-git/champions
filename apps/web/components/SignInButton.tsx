"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Props = { googleConfigured: boolean; className?: string; label?: string };

/** Starts Google sign-in and comes back to the same page afterwards. */
export function SignInButton({ googleConfigured, className, label = "Sign in with Google" }: Props) {
  const [busy, setBusy] = useState(false);
  if (!googleConfigured) {
    return (
      <Link href="/sign-in" className={className}>
        {label}
      </Link>
    );
  }
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const { error } = await authClient.signIn.social({
          provider: "google",
          callbackURL: `${location.pathname}${location.search}`,
          errorCallbackURL: "/sign-in",
        });
        // On success the browser is already on its way to Google.
        if (error) location.assign(`/sign-in?error=${encodeURIComponent(error.code ?? "unknown")}`);
      }}
    >
      {busy ? "Opening Google…" : label}
    </button>
  );
}
