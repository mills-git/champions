import { exportAccount } from "@champions/db";
import { currentUser } from "../../../../lib/auth";
import { getDb } from "../../../../lib/db";

/** The signed-in user's data as a file. Whose it is comes from the session only, never from the request. */
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Sign in to download your data.", { status: 401 });

  return new Response(JSON.stringify(await exportAccount(getDb(), user.id), null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="champions-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
