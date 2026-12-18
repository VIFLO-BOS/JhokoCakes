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
 * Site navigation (ARCHITECTURE §2.2): three floating pills over a transparent bar — the logo,
 * the links, and the visitor's account and cart. Below `lg` the links move into a full-screen
 * sheet. Sized so the logo, cart and menu buttons fit a 250px screen.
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

  const [scrolled, setScrolled] = useState(false);

  // Close the menu when the route changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  // The logo stands on the page at the top; once the page moves it gets a white backing so it
  // stays readable over whatever scrolls beneath it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const accountHref = cart.user ? (cart.user.isStaff ? "/admin" : "/account") : "/login";
  const accountLabel = cart.user ? (cart.user.isStaff ? "Dashboard" : "Your account") : "Sign in";
  const pill = "pointer-events-auto rounded-full bg-white/95 shadow-card backdrop-blur-sm";
  const iconButton = cn(pill, "relative grid size-11 shrink-0 place-items-center text-espresso transition-colors hover:bg-white");

  return (
    <>
      {/* First on the page, ahead of the banner's link. */}
      <a href="#main" className="fixed left-3 top-3 z-50 -translate-y-20 rounded-full bg-deep px-4 py-2 text-sm font-semibold text-ivory focus-visible:translate-y-0">
        Skip to content
      </a>
      {banner}
      <header className={cn("pointer-events-none top-0 z-40", banner === undefined ? "fixed inset-x-0" : "sticky")}>
        <div className="container-page flex items-center justify-between gap-1.5 py-3 2xs:gap-2">
          {/* The round logo needs more height than the 44px pills to stay legible. */}
          <LogoLink
            className={cn(
              "pointer-events-auto shrink-0 rounded-[1.25rem] p-1 transition-[background-color,box-shadow] duration-300",
              scrolled ? "bg-white/95 shadow-card backdrop-blur-sm" : "bg-transparent shadow-none",
            )}
            logoClassName="h-12 2xs:h-14 lg:h-[4.25rem]"
          />

          <nav aria-label="Main" className={cn(pill, "hidden h-11 items-center gap-0.5 px-1.5 lg:flex")}>
            {DESKTOP_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-[0.9375rem] font-medium text-espresso transition-colors hover:bg-ivory-deep",
                  isActive(pathname, item.href) && "bg-ivory-deep",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 2xs:gap-2">
            <Link href={accountHref} aria-label={accountLabel} title={accountLabel} className={cn(iconButton, "hidden 2xs:grid")}>
              <UserRound className="size-5" strokeWidth={1.75} />
              {cart.unreadNotifications > 0 ? <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-danger ring-2 ring-white" aria-hidden /> : null}
            </Link>

            <button type="button" onClick={cart.openCart} className={iconButton} aria-label={cart.count ? `Cart, ${cart.count} item${cart.count === 1 ? "" : "s"}` : "Cart"}>
              <ShoppingBag className="size-5" strokeWidth={1.75} />
              {cart.count ? (
                <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-deep px-1 text-[0.6875rem] font-semibold leading-5 text-ivory" aria-hidden>
                  {cart.count > 99 ? "99+" : cart.count}
                </span>
              ) : null}
            </button>

            <button type="button" onClick={() => setMenuOpen(true)} className={cn(iconButton, "lg:hidden")} aria-label="Open menu" aria-expanded={menuOpen}>
              <Menu className="size-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="right" className="pointer-events-auto">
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
