"use client";

import { useEffect, useState, useTransition } from "react";
import { getMyIdol, setMyIdol, type MyIdol, type SetIdolResult } from "@/app/actions/idol";
import { authClient } from "@/lib/auth-client";
import { SignInButton } from "./SignInButton";
import styles from "./IdolButton.module.css";

function failure(result: SetIdolResult): string | null {
  if (result.ok) return null;
  switch (result.reason) {
    case "signed-out":
      return "Your session has ended. Please sign in again.";
    case "unknown-champion":
      return "This champion can't be chosen right now.";
    case "too-soon":
      return `You can change your idol again on ${result.nextChangeAt.toLocaleDateString("en-GB", { dateStyle: "long" })}.`;
  }
}

/**
 * Lets a signed-in visitor make this champion their Sporting Idol. The profile page itself is
 * static, so who is signed in, and their current idol, is fetched here after it loads.
 */
export function IdolButton({ entityId, name, googleConfigured }: { entityId: string; name: string; googleConfigured: boolean }) {
  const [state, setState] = useState<MyIdol | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const userId = session?.user.id;

  // Follows signing in and out in the header, without a reload.
  useEffect(() => {
    if (sessionPending) return;
    if (!userId) {
      setState({ signedIn: false });
      return;
    }
    let current = true;
    getMyIdol().then(
      (idol) => current && setState(idol),
      () => current && setState({ signedIn: false }),
    );
    return () => {
      current = false;
    };
  }, [userId, sessionPending]);

  function choose(target: string | null) {
    setMessage(null);
    startTransition(async () => {
      const result = await setMyIdol(target);
      const problem = failure(result);
      if (problem) {
        setMessage(problem);
        return;
      }
      setState(await getMyIdol());
      setMessage(target ? `${name} is now your Sporting Idol.` : "Your Sporting Idol has been cleared.");
    });
  }

  let body;
  if (!state) {
    body = <span className={styles.placeholder} aria-hidden />;
  } else if (!state.signedIn) {
    body = (
      <SignInButton googleConfigured={googleConfigured} className={styles.choose} label="Sign in to choose your Sporting Idol" />
    );
  } else if (state.idol?.entityId === entityId) {
    body = (
      <>
        <p className={styles.current}>
          <span aria-hidden>★</span> Your Sporting Idol
        </p>
        <button type="button" className={styles.clear} disabled={pending} onClick={() => choose(null)}>
          Remove
        </button>
      </>
    );
  } else {
    body = (
      <>
        <button type="button" className={styles.choose} disabled={pending} onClick={() => choose(entityId)}>
          Make {name} your Sporting Idol
        </button>
        {state.idol && <p className={styles.note}>Replaces {state.idol.displayName}</p>}
      </>
    );
  }

  return (
    <div className={styles.idol}>
      {body}
      <p className={styles.message} aria-live="polite">
        {message}
      </p>
    </div>
  );
}
