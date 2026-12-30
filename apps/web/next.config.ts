import type { NextConfig } from "next";
import { isSitePublic } from "./lib/site-access";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@champions/cabinet-layout",
    "@champions/cabinet-viewer",
    "@champions/content-schema",
    "@champions/db",
  ],
  serverExternalPackages: ["postgres"],
  // The homepage checks the still image exists before showing it, so the hosted function needs
  // its own copy of the file, not only the one the CDN serves.
  outputFileTracingIncludes: { "/": ["./public/hero/**"] },
  async headers() {
    // While the site is private, keep it out of search engines at every level.
    const noIndex = { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] };
    return [
      ...(isSitePublic() ? [] : [noIndex]),
      // These files are named after their content, so a given name never changes.
      ...["/trophies/:file*.glb", "/surfaces/:file*.webp"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      })),
    ];
  },
};

export default nextConfig;
