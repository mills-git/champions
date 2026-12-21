"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setFollowing } from "@/app/actions/profile";
import styles from "./following.module.css";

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
