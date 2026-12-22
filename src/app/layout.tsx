import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/toaster";
import { fontVariables } from "@/app/fonts";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, siteUrl } from "@/lib/site";
import "@/styles/globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${SITE_NAME}: ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_NG",
    title: `${SITE_NAME}: ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF7F2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // The stylesheet sets scroll-behavior: smooth on <html>; this attribute tells Next to switch it off for the jump to the top on a route change.
    <html lang="en-NG" className={fontVariables} data-scroll-behavior="smooth">
      <body>
        {/* Scroll reveals start invisible in the server HTML. Without JavaScript nothing would ever show them, so show them.
            A ticker never starts moving without JavaScript either: its still row loses the edge fade and is centred. */}
        <noscript>
          <style>
            {
              "[data-reveal]{opacity:1!important;transform:none!important;filter:none!important;animation:none!important}.ticker{-webkit-mask-image:none!important;mask-image:none!important}.ticker-track{margin-inline:auto}"
            }
          </style>
        </noscript>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
