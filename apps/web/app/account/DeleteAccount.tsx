"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { deleteMyAccount } from "@/app/actions/account";
import { authClient } from "@/lib/auth-client";
import { TOO_MANY_TRIES } from "@/lib/rate-limit-message";
import styles from "./account.module.css";

export function DeleteAccount() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const hasAsked = useRef(false);

  // The pressed button disappears, so keyboard focus is moved to the safe choice, and back again.
  useEffect(() => {
    if (confirming) {
      hasAsked.current = true;
      cancelButton.current?.focus();
    } else if (hasAsked.current) {
      startButton.current?.focus();
    }
  }, [confirming]);

  function confirm() {
    setMessage(null);
    startTransition(async () => {
      const result = await deleteMyAccount().catch(() => null);
      if (!result?.ok) {
        setMessage(
          !result
            ? "Something went wrong, and your account has not been deleted. Please try again."
            : result.reason === "too-many"
              ? TOO_MANY_TRIES
              : "Your session has ended. Please sign in again.",
        );
        return;
      }
      // The session is already gone from the database. This clears the cookie and the header.
      await authClient.signOut();
      router.replace("/account?deleted");
      router.refresh();
    });
  }

  return (
    <div>
      {confirming ? (
        <div className={styles.confirm} role="group" aria-labelledby="confirm-question">
          <p id="confirm-question">Delete your account for good?</p>
          <button type="button" className={styles.danger} disabled={pending} onClick={confirm}>
            {pending ? "Deleting…" : "Yes, delete it"}
          </button>
          <button
            type="button"
            ref={cancelButton}
            className={styles.button}
            disabled={pending}
            onClick={() => {
              setMessage(null);
              setConfirming(false);
            }}
          >
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" ref={startButton} className={styles.danger} onClick={() => setConfirming(true)}>
          Delete my account
        </button>
      )}
      <p className={styles.status} aria-live="polite">
        {message}
      </p>
    </div>
  );
}
