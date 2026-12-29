import { useEffect, useState, useTransition } from "react";
import { getProfileState, setFollowing } from "@/app/actions/profile";
import { TOO_MANY_TRIES } from "./rate-limit-message";

/** Champions toggled since the page loaded, whose server-rendered state may be out of date after Back. */
const toggled = new Set<string>();

export function markFollowToggled(entityId: string) {
  toggled.add(entityId);
}

/** One champion's follow state and the way to change it, starting from what the server rendered. */
export function useFollow(entityId: string, initiallyFollowing: boolean) {
  const [following, setFollowed] = useState(initiallyFollowing);
  const [announcement, setAnnouncement] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Back restores the page as first fetched, so ask again about anything changed since.
  useEffect(() => {
    if (!toggled.has(entityId)) return;
    startTransition(async () => {
      const state = await getProfileState(entityId).catch(() => null);
      if (state?.signedIn) setFollowed(state.following);
    });
  }, [entityId]);

  /** `describe` words the announcement for screen readers, given the new state. */
  function toggle(describe: (following: boolean) => string) {
    if (pending) return;
    const next = !following;
    setProblem(null);
    setAnnouncement("");
    startTransition(async () => {
      try {
        const result = await setFollowing(entityId, next);
        if (!result.ok) {
          const messages = {
            "signed-out": "Your session has ended. Please sign in again.",
            "too-many": TOO_MANY_TRIES,
            "unknown-champion": "This champion can't be followed right now.",
          };
          setProblem(messages[result.reason]);
          return;
        }
        markFollowToggled(entityId);
        setFollowed(next);
        setAnnouncement(describe(next));
      } catch {
        setProblem("That didn't work. Please try again.");
      }
    });
  }

  return { following, pending, problem, announcement, toggle };
}
