import type { Metadata, Viewport } from "next";
import { requireUser } from "@/server/auth/session";
import { countUnreadNotifications } from "@/modules/customers";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CartProvider } from "@/components/cart/cart-context";
import { AccountNav } from "@/components/layout/account-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteNav } from "@/components/layout/site-nav";
import { MotionRoot } from "@/components/motion/reveal";

export const metadata: Metadata = { title: { default: "Your account", template: "%s | Your account | Jhoko Cakes" }, robots: { index: false, follow: false } };

/** The browser's own chrome (address bar, status bar) matches the dark page. */
export const viewport: Viewport = { themeColor: "#0A0703" };

/**
 * Customer dashboard. Every page inside is for the signed-in customer only.
 * Dark like the rest of the storefront (`data-theme="noir"`), but calm: no backdrops and no eased
 * scrolling. Without a banner the navigation is fixed, so the content is padded by its height.
 */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  const unread = await countUnreadNotifications(user.id);

  return (
    <CartProvider>
      <div data-theme="noir">
        <SiteNav />
        <MotionRoot>
          <main id="main" className="min-h-[70vh] pt-[calc(var(--nav-h)+1rem)] pb-16 min-[50.625rem]:pt-[calc(var(--nav-h)+2rem)] min-[50.625rem]:pb-24">
            <div className="container-site">
              <div className="flex min-w-0 flex-col-reverse gap-2 lg:flex-row lg:items-center lg:gap-6">
                <AccountNav unread={unread} className="min-w-0 lg:flex-1" />
                <SignOutButton className="-mr-2 min-h-11 self-end rounded-full px-2 text-fg-60 hover:text-gold-bright lg:self-auto" />
              </div>
              <div className="mt-8 min-w-0 min-[50.625rem]:mt-12">{children}</div>
            </div>
          </main>
        </MotionRoot>
        <SiteFooter />
        <CartDrawer />
      </div>
    </CartProvider>
  );
}
