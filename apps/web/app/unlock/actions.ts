"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACCESS_COOKIE,
  ACCESS_MAX_AGE_SECONDS,
  accessToken,
  safeEqual,
  safeNextPath,
} from "@/lib/access";

export async function unlock(_: { failed: boolean }, form: FormData) {
  const password = process.env.SITE_PASSWORD;
  const attempt = form.get("password");
  const next = safeNextPath(form.get("next"));

  if (!password || typeof attempt !== "string" || !safeEqual(attempt, password)) {
    return { failed: true };
  }

  const protocol = (await headers()).get("x-forwarded-proto");
  (await cookies()).set(ACCESS_COOKIE, await accessToken(password), {
    httpOnly: true,
    sameSite: "lax",
    secure: protocol === "https",
    maxAge: ACCESS_MAX_AGE_SECONDS,
    path: "/",
  });
  redirect(next);
}
