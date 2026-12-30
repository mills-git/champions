import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";
import { isSitePublic } from "@/lib/site-access";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  // Pages set only a title and description, which Next copies into the previews. Setting
  // `openGraph` on a page would replace all of this.
  openGraph: { siteName: SITE_NAME, locale: "en_GB", type: "website" },
  twitter: { card: "summary_large_image" },
  // Search engines stay out until the site is public.
  robots: isSitePublic() ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050b1c",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        {children}
        {/* Cookieless visit counts, shown in Vercel once Web Analytics is enabled there. */}
        <Analytics />
      </body>
    </html>
  );
}
