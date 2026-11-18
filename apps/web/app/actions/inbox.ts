"use server";

import { countUnread, markAllRead, setDailyDigest } from "@champions/db";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

/** Null when signed out. */
export async function getUnreadCount(): Promise<number | null> {
  const user = await currentUser();
  return user ? countUnread(getDb(), user.id) : null;
}

export async function markInboxRead(): Promise<void> {
  const user = await currentUser();
  if (user) await markAllRead(getDb(), user.id);
}

export async function setDigest(on: boolean): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  await setDailyDigest(getDb(), user.id, on === true);
  return { ok: true };
}
