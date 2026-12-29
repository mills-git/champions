"use client";

import { useEffect, useState, useTransition } from "react";
import { getProfileState, setFollowing, setMyIdol, type ProfileState, type SetIdolResult } from "@/app/actions/profile";
import { authClient } from "@/lib/auth-client";
import { changeLimitNote, tooSoonMessage } from "@/lib/idol-messages";
import { TOO_MANY_TRIES } from "@/lib/rate-limit-message";
import { markFollowToggled } from "@/lib/use-follow";
import { AgeNote } from "./AgeNote";
import { SignInButton } from "./SignInButton";
import styles from "./ProfileActions.module.css";

const SIGNED_OUT = "Your session has ended. Please sign in again.";

function idolFailure(result: SetIdolResult): string | null {
  if (result.ok) return null;
  switch (result.reason) {
    case "signed-out":
      return SIGNED_OUT;
    case "too-many":
      return TOO_MANY_TRIES;
    case "unknown-champion":
      return "This champion can't be chosen right now.";
    case "too-soon":
      return tooSoonMessage(result.nextChangeAt);
  }
}

/**
 * Follow and, for players, Sporting Idol controls for one champion. The profile page itself is
 * pre-built, so who is signed in, and what they've chosen, is fetched here after it loads.
 */
export function ProfileActions({
  entityId,
  name,
  canBeIdol,
  googleConfigured,
}: {
  entityId: string;
  name: string;
  /** Only players can be idols; teams are just followed. */
  canBeIdol: boolean;
  googleConfigured: boolean;
}) {
  const [state, setState] = useState<ProfileState | null>(null);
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
    getProfileState(entityId).then(
      (next) => current && setState(next),
      () => current && setState({ signedIn: false }),
    );
    return () => {
      current = false;
    };
  }, [entityId, userId, sessionPending]);

  function act(run: () => Promise<string | null>, success: string) {
    setMessage(null);
    startTransition(async () => {
      const problem = await run();
      if (problem) {
        setMessage(problem);
        return;
      }
      setState(await getProfileState(entityId));
      setMessage(success);
    });
  }

  const chooseIdol = (target: string | null) =>
    act(
      async () => idolFailure(await setMyIdol(target)),
      target ? `${name} is now your Sporting Idol.` : "Your Sporting Idol has been cleared.",
    );

  const toggleFollow = (follow: boolean) =>
    act(
      async () => {
        const result = await setFollowing(entityId, follow);
        if (result.ok) {
          markFollowToggled(entityId);
          return null;
        }
        if (result.reason === "too-many") return TOO_MANY_TRIES;
        return result.reason === "signed-out" ? SIGNED_OUT : "This champion can't be followed right now.";
      },
      follow ? `Following ${name}. New trophies will appear in your inbox.` : `You've stopped following ${name}.`,
    );

  let body;
  if (!state) {
    body = <span className={styles.placeholder} aria-hidden />;
  } else if (!state.signedIn) {
    body = (
      <>
        <SignInButton
          googleConfigured={googleConfigured}
          className={styles.action}
          label={canBeIdol ? "Sign in to follow or choose your Sporting Idol" : "Sign in to follow"}
        />
        <AgeNote />
      </>
    );
  } else {
    const isIdol = state.idol?.entityId === entityId;
    const limit = changeLimitNote(state.changeCooldownDays);
    body = (
      <>
        <button
          type="button"
          className={styles.action}
          aria-pressed={state.following}
          disabled={pending}
          onClick={() => toggleFollow(!state.following)}
        >
          {state.following ? "Following" : "Follow"}
        </button>
        {!canBeIdol ? null : isIdol ? (
          <>
            <p className={styles.current}>
              <span aria-hidden>★</span> Your Sporting Idol
            </p>
            <button type="button" className={styles.quiet} disabled={pending} onClick={() => chooseIdol(null)}>
              Remove idol
            </button>
          </>
        ) : (
          <button type="button" className={styles.action} disabled={pending} onClick={() => chooseIdol(entityId)}>
            Make {name} your Sporting Idol
          </button>
        )}
        {canBeIdol && !isIdol && state.idol && (
          <p className={styles.note}>Replaces {state.idol.displayName} as your idol</p>
        )}
        {canBeIdol && !isIdol && limit && <p className={styles.note}>{limit}</p>}
      </>
    );
  }

  return (
    <div className={styles.actions}>
      {body}
      <p className={styles.message} aria-live="polite">
        {message}
      </p>
    </div>
  );
}
