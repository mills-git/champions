"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { markInboxRead, setDigest } from "@/app/actions/inbox";
import { setFollowing } from "@/app/actions/profile";
import { authClient } from "@/lib/auth-client";
import styles from "./inbox.module.css";

/** Tells the header's unread count to refresh. */
export const INBOX_READ_EVENT = "champions:inbox-read";

/** Opening the inbox counts as reading it. Done after the page shows, so unread ones stay marked. */
export function MarkInboxRead({ unread }: { unread: number }) {
  useEffect(() => {
    if (unread === 0) return;
    markInboxRead().then(() => window.dispatchEvent(new Event(INBOX_READ_EVENT)));
  }, [unread]);
  return null;
}

export function DigestToggle({ initial }: { initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(event) => {
            const next = event.target.checked;
            setOn(next);
            setMessage(null);
            startTransition(async () => {
              const { ok } = await setDigest(next);
              if (!ok) {
                setOn(!next);
                setMessage("Your session has ended. Please sign in again.");
                return;
              }
              setMessage(next ? "Daily digest on." : "Daily digest off.");
            });
          }}
        />
        Email me a daily digest of trophy updates
      </label>
      <p className={styles.status} aria-live="polite">
        {message}
      </p>
    </div>
  );
}

export function UnfollowButton({ entityId, name }: { entityId: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={styles.unfollow}
      disabled={pending}
      aria-label={`Unfollow ${name}`}
      onClick={() =>
        startTransition(async () => {
          await setFollowing(entityId, false);
          router.refresh();
        })
      }
    >
      Unfollow
    </button>
  );
}

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className={styles.signOut}
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
