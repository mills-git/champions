import { revalidatePath } from "next/cache";
import { safeEqual } from "../../../lib/access";

/**
 * Called by the content sync workflow once it has changed the database. It sits outside the site
 * password, so it's protected by REVALIDATE_SECRET instead, sent as a bearer token.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    console.error("[revalidate] not run: REVALIDATE_SECRET isn't set for this deployment");
    return Response.json({ error: "REVALIDATE_SECRET is not set" }, { status: 503 });
  }
  const given = request.headers.get("authorization") ?? "";
  if (!safeEqual(given, `Bearer ${secret}`)) {
    console.warn(`[revalidate] refused: ${given ? "wrong secret" : "no secret"}`);
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }

  // Everything, because one win shows on several pages and syncs are rare.
  revalidatePath("/", "layout");
  console.log("[revalidate] cleared every cached page");
  return Response.json({ revalidated: true });
}
