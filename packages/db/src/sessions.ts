import { lt } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/** Better Auth only removes an expired session if its cookie comes back, so the rest are cleared here. */
export async function deleteExpiredSessions(db: Db, now: Date): Promise<number> {
  const deleted = await db.delete(t.session).where(lt(t.session.expiresAt, now)).returning({ id: t.session.id });
  return deleted.length;
}
