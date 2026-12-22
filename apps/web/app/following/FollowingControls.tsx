"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { getProfileState, setFollowing } from "@/app/actions/profile";
import styles from "./following.module.css";

/** Champions toggled since the page loaded, whose list entry may be out of date after Back. */
const toggled = new Set<string>();

/** Lets each chip tell its group whether it is still followed, so the heading's count stays right. */
const ReportFollowing = createContext<(entityId: string, following: boolean) => void>(() => {});

/** A headed group of champions, counting those still followed. */
export function FollowGroup({
  heading,
  headingId,
  total,
  children,
}: {
  heading: string;
  headingId: string;
  total: number;
  children: ReactNode;
}) {
  const [unfollowed, setUnfollowed] = useState<ReadonlySet<string>>(new Set());
  const report = useCallback((entityId: string, following: boolean) => {
    setUnfollowed((previous) => {
      if (previous.has(entityId) !== following) return previous;
      const next = new Set(previous);
      if (following) next.delete(entityId);
      else next.add(entityId);
      return next;
    });
  }, []);

  return (
    <section className={styles.group} aria-labelledby={headingId}>
      <h2 id={headingId}>
        {heading}
        {total > 0 && <span className={styles.count}> · {total - unfollowed.size}</span>}
      </h2>
      <ReportFollowing value={report}>{children}</ReportFollowing>
    </section>
  );
}

/**
 * One followed champion. Unfollowing takes effect at once, but the chip stays with an Undo until
 * the page is left, so nothing refreshes the list here.
 */
export function FollowChip({
  entityId,
  name,
  href,
  sport,
  children,
}: {
  entityId: string;
  name: string;
  href: string;
  sport: string;
  /** Sits after the name, for the country flag. */
  children?: ReactNode;
}) {
  const [following, setFollowed] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const report = useContext(ReportFollowing);

  useEffect(() => report(entityId, following), [report, entityId, following]);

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
      <span className={styles.champion}>
        <span>
          {!following && "Unfollowed "}
          <Link href={href}>{name}</Link>
          {children && (
            <>
              <span className={styles.divider} aria-hidden="true">
                |
              </span>
              {children}
            </>
          )}
        </span>
        <span className={styles.sport}>{sport}</span>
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
