"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, ACCESS_MAX_AGE_SECONDS, accessToken, safeEqual, safeNextPath } from "@/lib/access";
import { withinLimit } from "@/lib/rate-limit";

export type UnlockState = { failed: boolean; tooMany?: boolean };

/** Lets the try through if it can't be counted, so a database fault can't lock everyone out. */
async function mayTry(address: string): Promise<boolean> {
  try {
    return await withinLimit("unlock", address);
  } catch (error) {
    console.error("[unlock] couldn't count this try:", error);
    return true;
  }
}

export async function unlock(_: UnlockState, form: FormData): Promise<UnlockState> {
  const password = process.env.SITE_PASSWORD;
  const attempt = form.get("password");
  const next = safeNextPath(form.get("next"));
  const requestHeaders = await headers();

  // The host sets this header itself, so a visitor can't choose their own address.
  const address = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (password && !(await mayTry(address))) return { failed: false, tooMany: true };

  if (!password || typeof attempt !== "string" || !safeEqual(attempt, password)) {
    return { failed: true };
  }

  const protocol = requestHeaders.get("x-forwarded-proto");
  (await cookies()).set(ACCESS_COOKIE, await accessToken(password), {
    httpOnly: true,
    sameSite: "lax",
    secure: protocol === "https",
    maxAge: ACCESS_MAX_AGE_SECONDS,
    path: "/",
  });
  redirect(next);
}
