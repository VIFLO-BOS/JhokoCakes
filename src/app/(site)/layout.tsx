import type { Viewport } from "next";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CartProvider } from "@/components/cart/cart-context";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteNav } from "@/components/layout/site-nav";
import { SmoothScroll } from "@/components/noir/smooth-scroll";

/** The browser's own chrome (address bar, status bar) matches the dark page. */
export const viewport: Viewport = { themeColor: "#0A0703" };

/**
 * Public pages: the announcement bar, full navigation, footer and the cart drawer.
 * The `data-theme="noir"` wrapper turns on the dark design for everything inside it, and for
 * sheets, dialogs and toasts that render into <body> (see "Noir scope" in globals.css).
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <div data-theme="noir">
        <SmoothScroll />
        {/* The navigation takes its own space (--nav-h) below the announcement bar and sticks to the top once scrolled, so pages start below it. */}
        <SiteNav banner={<AnnouncementBar />} />
        <main id="main" className="min-h-[60vh]">
          {children}
        </main>
        <SiteFooter />
        <CartDrawer />
      </div>
    </CartProvider>
  );
}
