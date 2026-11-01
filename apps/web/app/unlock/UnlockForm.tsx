"use client";

import { useActionState } from "react";
import { unlock } from "./actions";
import styles from "./unlock.module.css";

export function UnlockForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(unlock, { failed: false });
  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="password">Password</label>
      <input id="password" name="password" type="password" autoComplete="current-password" autoFocus required />
      {state.failed && <p role="alert">That password isn't right.</p>}
      <button type="submit" disabled={pending}>
        {pending ? "Checking…" : "Enter"}
      </button>
    </form>
  );
}
