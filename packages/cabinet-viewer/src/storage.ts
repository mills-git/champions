/** Yes-or-no choices remembered on the device. */

/** Storage can be blocked (private modes, embedded frames), in which case every flag simply reads as unset. */
export function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function writeFlag(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // Nothing to do: the choice just won't survive a reload.
  }
}
