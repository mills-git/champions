export const ACCESS_COOKIE = "champions-access";
export const ACCESS_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** The cookie holds a hash, so the password itself never reaches the browser. */
export async function accessToken(password: string): Promise<string> {
  const bytes = new TextEncoder().encode(`champions-access:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

/** Only same-site paths are allowed, so a `next` in the address can't redirect elsewhere. */
export function safeNextPath(next: unknown): string {
  // Browsers drop tabs and newlines from an address, which can turn a path into another site's.
  if (typeof next !== "string" || /[\u0000-\u001f]/.test(next)) return "/";
  return /^\/(?![/\\])/.test(next) ? next : "/";
}
