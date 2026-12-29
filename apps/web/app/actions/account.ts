"use server";

import { deleteAccount } from "@champions/db";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { withinLimit } from "@/lib/rate-limit";

/** Takes no arguments, so people can only ever delete themselves. */
export async function deleteMyAccount(): Promise<{ ok: true } | { ok: false; reason: "signed-out" | "too-many" }> {
  const user = await currentUser();
  if (!user) return { ok: false, reason: "signed-out" };
  if (!(await withinLimit("deleteAccount", user.id))) return { ok: false, reason: "too-many" };
  await deleteAccount(getDb(), user.id);
  return { ok: true };
}
