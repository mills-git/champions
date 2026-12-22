"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { getProfileState, setFollowing } from "@/app/actions/profile";
import styles from "./following.module.css";

/** Champions toggled since the page loaded, whose list entry may be out of date after Back. */
const toggled = new Set<string>();

/**
 * One followed champion. Unfollowing takes effect at once, but the chip stays with an Undo until
 * the page is left, so nothing refreshes the list here.
 */
export function FollowChip({
  entityId,
  name,
  href,
  children,
}: {
  entityId: string;
  name: string;
  href: string;
  /** Sits after the name, for the country flag. */
  children?: ReactNode;
}) {
  const [following, setFollowed] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Back restores the list as first fetched, so ask again about anything changed since.
  useEffect(() => {
    if (!toggled.has(entityId)) return;
    startTransition(async () => {
      const state = await getProfileState(entityId).catch(() => null);
      if (state?.signedIn) setFollowed(state.following);
    });
  }, [entityId]);

  function toggle() {
    if (pending) return;
    const next = !following;
    setProblem(null);
    setAnnouncement("");
    startTransition(async () => {
      try {
        const result = await setFollowing(entityId, next);
        if (!result.ok) {
          setProblem(
            result.reason === "signed-out"
              ? "Your session has ended. Please sign in again."
              : "This champion can't be followed right now.",
          );
          return;
        }
        toggled.add(entityId);
        setFollowed(next);
        setAnnouncement(next ? `Following ${name} again.` : `Unfollowed ${name}. You can undo this.`);
      } catch {
        setProblem("That didn't work. Please try again.");
      }
    });
  }

  return (
    <li className={following ? undefined : styles.unfollowed}>
      <span>
        {!following && "Unfollowed "}
        <Link href={href}>{name}</Link>
        {children}
      </span>
      {/* aria-disabled rather than disabled, which would drop keyboard focus while saving. */}
      <button
        type="button"
        className={styles.toggle}
        aria-disabled={pending}
        aria-label={following ? `Unfollow ${name}` : `Undo unfollowing ${name}`}
        onClick={toggle}
      >
        {following ? "Unfollow" : "Undo"}
      </button>
      <span role="status" className={styles.srOnly}>
        {announcement}
      </span>
      {problem && (
        <span role="alert" className={styles.problem}>
          {problem}
        </span>
      )}
    </li>
  );
}
