import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, accessToken, safeEqual } from "./lib/access";
import { isSitePublic } from "./lib/site-access";

export async function proxy(request: NextRequest) {
  if (isSitePublic()) return NextResponse.next();

  const password = process.env.SITE_PASSWORD;

  if (!password) {
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    // A private site must not open up because a setting went missing.
    return new NextResponse("Site is not configured.", { status: 503 });
  }

  const cookie = request.cookies.get(ACCESS_COOKIE)?.value;
  if (cookie && safeEqual(cookie, await accessToken(password))) return NextResponse.next();

  const unlock = request.nextUrl.clone();
  unlock.pathname = "/unlock";
  unlock.search = "";
  unlock.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(unlock);
}

export const config = {
  // The cron and revalidate routes have their own secrets, since a scheduler or workflow can't type the site password.
  // Unsubscribe links are signed, and a mail app can't type it either.
  // The privacy notice is open, because Google's sign-in settings link to it before the site is public.
  // Crawlers must be able to read robots.txt, which tells them to stay out of a private site.
  matcher: [
    "/((?!unlock|privacy|api/cron|api/revalidate|api/unsubscribe|_next/static|_next/image|favicon.ico|icon.svg|robots\\.txt).*)",
  ],
};
