import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@champions/cabinet-layout", "@champions/cabinet-viewer", "@champions/content-schema", "@champions/db"],
  serverExternalPackages: ["postgres"],
  async headers() {
    // The site is private, so keep it out of search engines at every level.
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
