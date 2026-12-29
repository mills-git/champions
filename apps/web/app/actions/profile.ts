"use server";

import { revalidatePath } from "next/cache";
import { chooseIdol, getIdol, isFollowing, listFollows, setFollow, type ChooseIdolResult } from "@champions/db";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { IDOL_RULES } from "@/lib/idols";
import { withinLimit } from "@/lib/rate-limit";

export type ProfileState =
  | { signedIn: false }
  | {
      signedIn: true;
      idol: { entityId: string; displayName: string } | null;
      following: boolean;
      changeCooldownDays: number;
    };

/** What the signed-in visitor has chosen about one champion, for its profile page. */
export async function getProfileState(entityId: string): Promise<ProfileState> {
  const user = await currentUser();
  if (!user) return { signedIn: false };
  const db = getDb();
  const [idol, following] = await Promise.all([getIdol(db, user.id), isFollowing(db, user.id, String(entityId))]);
  return {
    signedIn: true,
    idol: idol && { entityId: idol.entityId, displayName: idol.displayName },
    following,
    changeCooldownDays: IDOL_RULES.changeCooldownDays,
  };
}

/** The ids the signed-in visitor follows, or null when nobody is signed in. */
export async function getFollowedIds(): Promise<string[] | null> {
  const user = await currentUser();
  if (!user) return null;
  return (await listFollows(getDb(), user.id)).map((follow) => follow.entityId);
}

export type SetIdolResult = ChooseIdolResult | { ok: false; reason: "signed-out" | "too-many" };

/** Makes a champion the signed-in user's idol, or clears it with null. */
export async function setMyIdol(entityId: string | null): Promise<SetIdolResult> {
  if (entityId !== null && typeof entityId !== "string") return { ok: false, reason: "unknown-champion" };
  const user = await currentUser();
  if (!user) return { ok: false, reason: "signed-out" };
  if (!(await withinLimit("follow", user.id))) return { ok: false, reason: "too-many" };
  const result = await chooseIdol(getDb(), user.id, entityId, { rules: IDOL_RULES });
  if (result.ok && result.changed) revalidatePath("/idols");
  return result;
}

export type SetFollowResult = { ok: true } | { ok: false; reason: "signed-out" | "unknown-champion" | "too-many" };

export async function setFollowing(entityId: string, following: boolean): Promise<SetFollowResult> {
  if (typeof entityId !== "string") return { ok: false, reason: "unknown-champion" };
  const user = await currentUser();
  if (!user) return { ok: false, reason: "signed-out" };
  if (!(await withinLimit("follow", user.id))) return { ok: false, reason: "too-many" };
  return setFollow(getDb(), user.id, entityId, following === true);
}
