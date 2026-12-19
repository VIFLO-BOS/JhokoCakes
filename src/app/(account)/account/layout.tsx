import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { countUnreadNotifications } from "@/modules/customers";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { CartProvider } from "@/components/cart/cart-context";
import { AccountNav } from "@/components/layout/account-nav";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteNav } from "@/components/layout/site-nav";

export const metadata: Metadata = { title: { default: "Your account", template: "%s · Your account · Jhoko Cakes" }, robots: { index: false, follow: false } };

/** Customer dashboard. Every page inside is for the signed-in customer only. */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/account");
  const unread = await countUnreadNotifications(user.id);

  return (
    <CartProvider>
      <SiteNav />
      <main id="main" className="min-h-[70vh] pb-16 pt-[6.5rem] sm:pb-24 lg:pt-32">
        <div className="container-page">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-eyebrow text-champagne-ink">Your account</p>
              <p className="mt-1 truncate font-serif text-2xl font-medium text-espresso">Hello, {user.name.split(/\s+/)[0]}</p>
            </div>
            <SignOutButton className="lg:hidden" />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
            <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
              <AccountNav unread={unread} />
            </aside>
            <div className="min-w-0">{children}</div>
          </div>
        </div>
      </main>
      <SiteFooter />
      <CartDrawer />
    </CartProvider>
  );
}
