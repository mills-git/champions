"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getFollowedIds } from "@/app/actions/profile";
import { authClient } from "@/lib/auth-client";

/** Undefined until it is known, and null when nobody is signed in. */
type Followed = ReadonlySet<string> | null | undefined;

const FollowedContext = createContext<Followed>(undefined);

export function useFollowedIds() {
  return useContext(FollowedContext);
}

/**
 * Fetches who the visitor follows once for a whole list, after the page has loaded, so that
 * rendering the page needs no per-visitor query. Signed-out visitors cause no request for it.
 */
export function FollowsProvider({ children }: { children: ReactNode }) {
  const [followed, setFollowed] = useState<Followed>(undefined);
  const { data: session, isPending } = authClient.useSession();
  const userId = session?.user.id;

  // Follows signing in and out in the header, without a reload.
  useEffect(() => {
    if (isPending) return;
    if (!userId) {
      setFollowed(null);
      return;
    }
    let current = true;
    setFollowed(undefined);
    getFollowedIds().then(
      (ids) => current && setFollowed(ids && new Set(ids)),
      () => current && setFollowed(null),
    );
    return () => {
      current = false;
    };
  }, [userId, isPending]);

  return <FollowedContext value={followed}>{children}</FollowedContext>;
}
