"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { MAIN_NAV } from "@/lib/site";
import { cn } from "@/lib/utils";
import { LogoLink } from "@/components/brand/logo";
import { useCart } from "@/components/cart/cart-context";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/**
 * Site navigation: one solid bar in the black of the logo, so the gold logo sits on it exactly as
 * it was drawn. Logo on the left, links in the middle, account and cart on the right. Below `lg`
 * the links move into a full-screen sheet. Sized so the logo, cart and menu buttons fit a 250px
 * screen. The bar is 72px tall, 96px from `lg`: the logo is a detailed emblem and needs the height.
 *
 * `banner` (the announcement bar on public pages) sits above the bar and scrolls away. With it,
 * the bar takes its own place at the top and sticks once scrolled; without it the bar is fixed
 * and the page pads its content for it.
 */

const DESKTOP_LINKS = MAIN_NAV.filter((item) => item.href !== "/gallery");

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNav({ banner }: { banner?: ReactNode }) {
  const pathname = usePathname();
  const cart = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  // Close the menu when the route changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  const accountHref = cart.user ? (cart.user.isStaff ? "/admin" : "/account") : "/login";
  const accountLabel = cart.user ? (cart.user.isStaff ? "Dashboard" : "Your account") : "Sign in";
  const iconButton = "relative grid size-11 shrink-0 place-items-center rounded-full text-ivory transition-colors hover:bg-white/10 hover:text-champagne";

  return (
    <>
      {/* First on the page, ahead of the banner's link. */}
      <a href="#main" className="fixed left-3 top-3 z-50 -translate-y-20 rounded-full bg-champagne px-4 py-2 text-sm font-semibold text-deep focus-visible:translate-y-0">
        Skip to content
      </a>
      {banner}
      <header className={cn("on-dark top-0 z-40 bg-deep text-ivory", banner === undefined ? "fixed inset-x-0" : "sticky")}>
        <div className="container-page flex h-[4.5rem] items-center justify-between gap-2 lg:grid lg:h-24 lg:grid-cols-[1fr_auto_1fr] lg:gap-8">
          <LogoLink tone="light" className="shrink-0 justify-self-start rounded-lg" logoClassName="h-[3.875rem] lg:h-[5.25rem]" />

          <nav aria-label="Main" className="hidden items-center gap-7 lg:flex xl:gap-10">
            {DESKTOP_LINKS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative whitespace-nowrap rounded-sm py-2 text-[0.6875rem] font-medium uppercase tracking-[0.2em] transition-colors hover:text-champagne",
                    // A gold hairline under the link: drawn in from the left on hover, fixed on the current page.
                    "after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:bg-champagne after:transition-transform after:duration-300",
                    active ? "text-champagne after:scale-x-100" : "text-ivory/80 after:scale-x-0 hover:after:scale-x-100",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center justify-self-end 2xs:gap-0.5">
            <Link href={accountHref} aria-label={accountLabel} title={accountLabel} className={cn(iconButton, "hidden 2xs:grid")}>
              <UserRound className="size-[1.375rem]" strokeWidth={1.5} />
              {cart.unreadNotifications > 0 ? <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-champagne ring-2 ring-deep" aria-hidden /> : null}
            </Link>

            <button type="button" onClick={cart.openCart} className={iconButton} aria-label={cart.count ? `Cart, ${cart.count} item${cart.count === 1 ? "" : "s"}` : "Cart"}>
              <ShoppingBag className="size-[1.375rem]" strokeWidth={1.5} />
              {cart.count ? (
                <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-champagne px-1 text-[0.6875rem] font-semibold leading-5 text-deep" aria-hidden>
                  {cart.count > 99 ? "99+" : cart.count}
                </span>
              ) : null}
            </button>

            <button type="button" onClick={() => setMenuOpen(true)} className={cn(iconButton, "lg:hidden")} aria-label="Open menu" aria-expanded={menuOpen}>
              <Menu className="size-[1.375rem]" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
              <SheetDescription className="sr-only">Site navigation</SheetDescription>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col px-2 pb-6">
              {MAIN_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(pathname, item.href) ? "page" : undefined}
                  className={cn("rounded-control px-4 py-3.5 font-serif text-2xl text-espresso transition-colors hover:bg-ivory-deep", isActive(pathname, item.href) && "bg-ivory-deep")}
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-4 h-px bg-line" />
              {[
                { label: accountLabel, href: accountHref },
                { label: "Track an order", href: "/track-order" },
                { label: "Contact", href: "/contact" },
                { label: "FAQ", href: "/faq" },
              ].map((item) => (
                <Link key={item.href} href={item.href} className="rounded-control px-4 py-3 text-base font-medium text-cocoa transition-colors hover:bg-ivory-deep hover:text-espresso">
                  {item.label}
                </Link>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </header>
    </>
  );
}
