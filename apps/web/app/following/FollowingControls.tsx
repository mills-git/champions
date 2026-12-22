"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useFollow } from "@/lib/use-follow";
import styles from "./following.module.css";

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
  const { following, pending, problem, announcement, toggle } = useFollow(entityId, true);
  const report = useContext(ReportFollowing);

  useEffect(() => report(entityId, following), [report, entityId, following]);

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
        onClick={() => toggle((now) => (now ? `Following ${name} again.` : `Unfollowed ${name}. You can undo this.`))}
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
