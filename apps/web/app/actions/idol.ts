"use server";

import { revalidatePath } from "next/cache";
import { chooseIdol, getIdol, type ChooseIdolResult } from "@champions/db";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { IDOL_RULES } from "@/lib/idols";

export type MyIdol = { signedIn: false } | { signedIn: true; idol: { entityId: string; displayName: string } | null };

export async function getMyIdol(): Promise<MyIdol> {
  const user = await currentUser();
  if (!user) return { signedIn: false };
  const idol = await getIdol(getDb(), user.id);
  return { signedIn: true, idol: idol && { entityId: idol.entityId, displayName: idol.displayName } };
}

export type SetIdolResult = ChooseIdolResult | { ok: false; reason: "signed-out" };

/** Makes a champion the signed-in user's idol, or clears it with null. */
export async function setMyIdol(entityId: string | null): Promise<SetIdolResult> {
  if (entityId !== null && typeof entityId !== "string") return { ok: false, reason: "unknown-champion" };
  const user = await currentUser();
  if (!user) return { ok: false, reason: "signed-out" };
  const result = await chooseIdol(getDb(), user.id, entityId, { rules: IDOL_RULES });
  if (result.ok && result.changed) revalidatePath("/idols");
  return result;
}
