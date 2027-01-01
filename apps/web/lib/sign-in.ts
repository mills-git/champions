import { safeNextPath } from "./access";

const SIGN_IN = "/sign-in";

/** Where to send someone once they're signed in: never the sign-in page, which may be showing an old error. */
export function returnPath(next: unknown): string {
  const path = safeNextPath(next);
  return /^\/sign-in\/?$/.test(new URL(path, "http://site").pathname) ? "/" : path;
}

/** The addresses Google sign-in returns to, from the page it was started on. */
export function signInTargets(pathname: string, search: string) {
  const callbackURL =
    pathname === SIGN_IN ? returnPath(new URLSearchParams(search).get("next")) : `${pathname}${search}`;
  // A failed attempt lands on the sign-in page, which needs to know where a retry should go.
  const errorCallbackURL = callbackURL === "/" ? SIGN_IN : `${SIGN_IN}?${new URLSearchParams({ next: callbackURL })}`;
  return { callbackURL, errorCallbackURL };
}

/** The sign-in page showing why an attempt failed to start. */
export function signInErrorPath(errorCallbackURL: string, reason: string): string {
  const separator = errorCallbackURL.includes("?") ? "&" : "?";
  return `${errorCallbackURL}${separator}${new URLSearchParams({ error: reason })}`;
}
