import { exportAccount } from "@champions/db";
import { currentUser } from "../../../../lib/auth";
import { getDb } from "../../../../lib/db";
import { LIMITS, withinLimit } from "../../../../lib/rate-limit";
import { TOO_MANY_TRIES } from "../../../../lib/rate-limit-message";

/** The signed-in user's data as a file. Whose it is comes from the session only, never from the request. */
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Sign in to download your data.", { status: 401 });
  if (!(await withinLimit("exportData", user.id))) {
    return new Response(TOO_MANY_TRIES, {
      status: 429,
      headers: { "Retry-After": String(LIMITS.exportData.window) },
    });
  }

  return new Response(JSON.stringify(await exportAccount(getDb(), user.id), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="champions-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
