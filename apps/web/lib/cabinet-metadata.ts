import type { Metadata } from "next";
import { getCabinet } from "@champions/db";
import { getDb } from "./db";
import { SITE_NAME } from "./site";

export async function cabinetMetadata(slug: string, kind: "person" | "team"): Promise<Metadata> {
  const cabinet = await getCabinet(getDb(), slug, kind);
  if (!cabinet) return { title: SITE_NAME };
  return {
    title: `${cabinet.displayName} trophy cabinet | ${SITE_NAME}`,
    description: `Walk through the trophy cabinet of ${cabinet.displayName} in 3D.`,
  };
}
