import { eq } from "drizzle-orm";
import type { Db } from "./client";
import * as t from "./schema";

/** Every user table cascades from `user`, so this one statement removes it all, or nothing. */
export async function deleteAccount(db: Db, userId: string): Promise<void> {
  await db.delete(t.user).where(eq(t.user.id, userId));
}
