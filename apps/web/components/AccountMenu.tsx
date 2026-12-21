"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getUnreadCount } from "@/app/actions/inbox";
import { INBOX_READ_EVENT } from "@/app/inbox/InboxControls";
import { authClient } from "@/lib/auth-client";
import { SignInButton } from "./SignInButton";
import styles from "./SiteHeader.module.css";

export function AccountMenu({ googleConfigured }: { googleConfigured: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data, isPending } = authClient.useSession();
  const userId = data?.user.id;
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let current = true;
    const refresh = () =>
      getUnreadCount().then(
        (n) => current && setUnread(n ?? 0),
        () => {},
      );
    refresh();
    window.addEventListener(INBOX_READ_EVENT, refresh);
    return () => {
      current = false;
      window.removeEventListener(INBOX_READ_EVENT, refresh);
    };
  }, [userId, pathname]);

  // Holds the space, so the header doesn't shift when the session arrives.
  if (isPending) return <span className={styles.accountPlaceholder} aria-hidden />;
  if (!data)
    return <SignInButton googleConfigured={googleConfigured} className={styles.accountButton} label="Sign in" />;

  return (
    <div className={styles.account}>
      <Link
        href="/following"
        className={styles.accountLink}
        aria-current={pathname === "/following" ? "page" : undefined}
      >
        Following
      </Link>
      <Link href="/inbox" className={styles.accountLink} aria-current={pathname === "/inbox" ? "page" : undefined}>
        Inbox
        {unread > 0 && (
          <span className={styles.badge}>
            {unread > 99 ? "99+" : unread}
            <span className={styles.hidden}> new</span>
          </span>
        )}
      </Link>
      <button
        type="button"
        className={`${styles.accountButton} ${styles.signOut}`}
        onClick={async () => {
          await authClient.signOut();
          router.refresh();
        }}
      >
        Sign out
      </button>
    </div>
  );
}
