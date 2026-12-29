import type { MetadataRoute } from "next";
import { getSitemapPaths } from "@champions/db";
import { getDb } from "../lib/db";
import { siteUrl } from "../lib/site";
import { isSitePublic } from "../lib/site-access";

// Reads the database per request, so a build never needs one.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isSitePublic()) return [];
  const paths = ["/", "/competitions", "/idols", "/about", "/credits", "/privacy", ...(await getSitemapPaths(getDb()))];
  return paths.map((path) => ({ url: `${siteUrl()}${path}` }));
}
