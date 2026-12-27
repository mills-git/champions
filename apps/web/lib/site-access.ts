/** Previews stay gated even if `SITE_PUBLIC` reaches them; `VERCEL_ENV` is unset away from Vercel. */
export function isSitePublic(env: Record<string, string | undefined> = process.env): boolean {
  if (env.SITE_PUBLIC !== "true") return false;
  return !env.VERCEL_ENV || env.VERCEL_ENV === "production";
}
