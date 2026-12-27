import type { MetadataRoute } from "next";
import { siteUrl } from "../lib/site";
import { isSitePublic } from "../lib/site-access";

export default function robots(): MetadataRoute.Robots {
  if (!isSitePublic()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
