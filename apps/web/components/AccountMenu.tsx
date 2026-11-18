"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { SignInButton } from "./SignInButton";
import styles from "./SiteHeader.module.css";

export function AccountMenu({ googleConfigured }: { googleConfigured: boolean }) {
  const router = useRouter();
  const { data, isPending } = authClient.useSession();

  // Holds the space, so the header doesn't shift when the session arrives.
  if (isPending) return <span className={styles.accountPlaceholder} aria-hidden />;
  if (!data) return <SignInButton googleConfigured={googleConfigured} className={styles.accountButton} label="Sign in" />;

  const firstName = data.user.name.split(" ")[0] || data.user.name;
  return (
    <div className={styles.account}>
      <span className={styles.accountName}>{firstName}</span>
      <button
        type="button"
        className={styles.accountButton}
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
