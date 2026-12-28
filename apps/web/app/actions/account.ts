"use server";

import { deleteAccount } from "@champions/db";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

/** Takes no arguments, so people can only ever delete themselves. */
export async function deleteMyAccount(): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  await deleteAccount(getDb(), user.id);
  return { ok: true };
}
