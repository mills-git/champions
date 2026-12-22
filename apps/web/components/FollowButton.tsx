"use client";

import { useFollow } from "@/lib/use-follow";
import { SignInButton } from "./SignInButton";
import styles from "./FollowButton.module.css";

type ToggleProps = { entityId: string; name: string; initiallyFollowing: boolean };

/** Follows or unfollows one champion from a list; signed-out visitors are offered sign-in instead. */
export function FollowButton({
  signedIn,
  googleConfigured,
  ...champion
}: ToggleProps & { signedIn: boolean; googleConfigured: boolean }) {
  if (signedIn) return <FollowToggle {...champion} />;
  return (
    <SignInButton
      googleConfigured={googleConfigured}
      className={styles.follow}
      label="Follow"
      ariaLabel={`Follow ${champion.name}`}
    />
  );
}

function FollowToggle({ entityId, name, initiallyFollowing }: ToggleProps) {
  const { following, pending, problem, announcement, toggle } = useFollow(entityId, initiallyFollowing);
  return (
    <>
      {/* The name stays put and aria-pressed carries the state. aria-disabled keeps keyboard focus. */}
      <button
        type="button"
        className={styles.follow}
        aria-label={`Follow ${name}`}
        aria-pressed={following}
        aria-disabled={pending}
        onClick={() => toggle((now) => (now ? `Following ${name}.` : `Unfollowed ${name}.`))}
      >
        {following ? "Following" : "Follow"}
      </button>
      <span role="status" className={styles.srOnly}>
        {announcement}
      </span>
      {problem && (
        <span role="alert" className={styles.problem}>
          {problem}
        </span>
      )}
    </>
  );
}
