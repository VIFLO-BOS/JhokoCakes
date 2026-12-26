"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag, UserRound } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { MAIN_NAV } from "@/lib/site";
import { cn } from "@/lib/utils";
import { LogoLink } from "@/components/brand/logo";
import { useCart } from "@/components/cart/cart-context";
import { PillLink } from "@/components/noir/pill-button";
import { GoldDot } from "@/components/noir/surface";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/**
 * Site navigation: a floating glass bar. Logo on the left, links in the middle, account and cart
 * on the right. At the top of the page it is as wide as the page container; once the page scrolls
 * it narrows to a 900px pill (from 1024px). Both ends travel inward by the same amount, so the
 * links in the middle stay where they are. Below 1024px the links live in a sheet.
 *
 * The header itself is a transparent strip that lets clicks through; only the bar takes them.
 * - With `banner` (public pages): the banner sits above in normal flow and scrolls away; the
 *   header keeps its own height (`--nav-h`) and sticks, so page content starts below the bar.
 *   A hero that should run behind the bar pulls itself up by `--nav-h`.
 * - Without `banner` (the account area): the header is fixed and the page pads its content.
 *
 * Inside the dark design the bar is dark blurred glass: the hero's orb and the page still show
 * through it, dimmed. The logo is gold and the orb behind it is gold too, and once the page scrolls
 * a white photograph can pass under the labels, so:
 * - the glass always carries a dark tint. Without it the logo is lost on the orb;
 * - every label carries a light dark edge close to its ink. On the dark page it cannot be seen;
 * - the quiet text is brighter than the template's 60% white wherever something pale can be behind it.
 * Every colour here is named outright, so on a page that has not been moved to the dark design yet
 * (the account area) it is the same bar with a solid dark fill.
 */

/** Gallery and About are in the menu sheet and the footer; five links fit the 900px bar. */
const DESKTOP_LINKS = MAIN_NAV.filter(
  (item) => item.href !== "/gallery" && item.href !== "/about",
);

/** How far the page scrolls before the bar narrows. */
const COMPACT_AFTER = 16;

/** A 0.6s spring with no bounce, sampled, for the width change. Browsers without linear() fall back to the default curve. */
const SPRING: CSSProperties = {
  transitionTimingFunction:
    "linear(0, 0.079 5%, 0.236 10%, 0.403 15%, 0.551 20%, 0.764 30%, 0.883 40%, 0.944 50%, 0.974 60%, 0.988 70%, 0.995 80%, 0.998 90%, 1)",
};

/** The template's glass: 5% black at the left running to 5% white, over a 15px blur. */
const GLASS_FILL =
  "in-data-[theme=noir]:bg-[image:linear-gradient(90deg,rgb(0_0_0/0.05)_0%,rgb(255_255_255/0.05)_64.6%)] in-data-[theme=noir]:backdrop-blur-[15px]";

/** The tint on the glass: dark enough for the gold logo on the gold orb, and for white labels over a pure white photograph; both still show through. */
const GLASS_TINT = "in-data-[theme=noir]:bg-[rgb(10_7_3/0.7)]";

/**
 * The halo: a thin edge of the page's own black close to the ink, and a wide faint one behind it.
 * It is kept light on purpose. A dense halo reads as a dark smudge behind the lockup on the orb and
 * as subtitles over photographs, and the template has neither; the tint above carries the
 * contrast over photographs, and on the dark page the halo cannot be seen at all.
 * The logo and the icons are drawings, so they take it as a filter.
 * These are constants, so the server and the browser render the same inline style.
 */
const HALO_TEXT = "0 0 2px rgb(10 7 3 / 0.4), 0 1px 12px rgb(10 7 3 / 0.3)";
const HALO_LINK: CSSProperties = {
  textShadow: "0 0 2px rgb(10 7 3 / 0.5), 0 1px 12px rgb(10 7 3 / 0.4)",
};
const HALO_ICON =
  "drop-shadow(0 0 2px rgb(10 7 3 / 0.4)) drop-shadow(0 1px 6px rgb(10 7 3 / 0.3))";
const BAR_STYLE = {
  ...SPRING,
  textShadow: HALO_TEXT,
  "--halo-icon": HALO_ICON,
} as CSSProperties;

const GOLD_RAMP =
  "bg-[linear-gradient(180deg,#f6e3a1_0%,#e2bc53_34%,#d4af37_62%,#b8902c_100%)]";

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function SiteNav({ banner }: { banner?: ReactNode }) {
  const pathname = usePathname();
  const cart = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const cartButton = useRef<HTMLButtonElement>(null);
  const openedCartHere = useRef(false);

  // Close the menu when the route changes.
  useEffect(() => setMenuOpen(false), [pathname]);

  // The bar narrows once the page has scrolled, and widens again at the very top.
  useEffect(() => {
    const update = () => setCompact(window.scrollY > COMPACT_AFTER);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // The sheet belongs to narrow screens: close it if the window grows to where the links show.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => {
      if (wide.matches) setMenuOpen(false);
    };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  // The cart drawer has no trigger of its own, so nothing hands the keyboard back when it closes.
  // If it was opened from here and focus is left on nothing, return it to the cart button.
  const cartOpen = cart.isOpen;
  
  useEffect(() => {
    if (cartOpen || !openedCartHere.current) return;
    openedCartHere.current = false;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      const focused = document.activeElement;
      const lost = !focused || focused === document.body;
      // While the drawer slides away, focus is still inside it: wait for it to go.
      const closing = !lost && focused.closest('[role="dialog"]') !== null;
      if (lost) cartButton.current?.focus({ preventScroll: true });
      if (!closing || tries >= 12) window.clearInterval(timer);
    }, 80);
    return () => window.clearInterval(timer);
  }, [cartOpen]);

  const accountHref = cart.user
    ? cart.user.isStaff
      ? "/admin"
      : "/account"
    : "/login";
  const accountLabel = cart.user
    ? cart.user.isStaff
      ? "Dashboard"
      : "Your account"
    : "Sign in";
  const unread = cart.unreadNotifications;
  const count = cart.count;
  const countText = count === null ? "" : count > 99 ? "99+" : String(count);
  const quietCircle =
    "relative size-11 shrink-0 place-items-center rounded-full text-fg-80 transition-colors duration-200 hover:bg-hair-10 hover:text-fg";

  return (
    <>
      {/* First on the page, ahead of the banner's link. */}
      <a
        href="#main"
        className="btn btn-gold fixed top-3 left-3 z-50 -translate-y-24 px-6 focus-visible:translate-y-0"
      >
        Skip to content
      </a>
      {banner}
      <header
        className={cn(
          "on-dark pointer-events-none top-0 z-40 h-(--nav-h)",
          banner === undefined ? "fixed inset-x-0" : "sticky",
        )}
      >
        <div className="container-site flex justify-center pt-(--nav-top)">
          <div
            data-compact={compact ? "" : undefined}
            style={BAR_STYLE}
            className={cn(
              "pointer-events-auto relative flex h-(--nav-pill) w-full items-center justify-between gap-2 rounded-full border border-hair-10 bg-noir-raised pr-[5px] pl-3 2xs:pl-[15px] lg:pr-[15px]",
              GLASS_FILL,
              GLASS_TINT,
              "transition-[width] duration-[600ms]",
              compact && "lg:w-[56.25rem]",
            )}
          >
            {/* Sized from the bar's own height, so it can never change it. */}
            <LogoLink
              size="nav"
              className="relative shrink-0 rounded-lg"
              logoClassName="[filter:var(--halo-icon)]"
            />

            <nav aria-label="Main" className="relative hidden lg:block">
              <ul className="flex items-center">
                {DESKTOP_LINKS.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.href}>
                      {/* 12px each side makes the 24px gap of the design and a target at least 44px wide. */}
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        style={HALO_LINK}
                        className={cn(
                          "relative inline-flex h-11 items-center rounded-full px-3 text-sm font-normal tracking-[-0.01em] whitespace-nowrap transition-colors duration-200",
                          // 60% white as in the template while the links lie on the dark hero (from 1280px, at the top of the page); 80% below that, where the first two lie on the orb.
                          // Once the page scrolls they are full white: over a white photograph nothing dimmer reaches 4.5:1 through glass this light.
                          active
                            ? "text-fg"
                            : compact
                              ? "text-fg hover:text-gold-bright"
                              : "text-fg-80 hover:text-gold-bright xl:text-fg-60 xl:hover:text-gold-bright",
                        )}
                      >
                        {item.label}
                        {active ? (
                          <GoldDot
                            size={4}
                            className="absolute bottom-1 left-1/2 -translate-x-1/2"
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="relative flex shrink-0 items-center gap-1 lg:gap-2">
              <Link
                href={accountHref}
                aria-label={
                  unread > 0
                    ? `${accountLabel}, ${plural(unread, "unread notification")}`
                    : accountLabel
                }
                title={accountLabel}
                className={cn(quietCircle, "hidden 2xs:grid")}
              >
                <UserRound
                  aria-hidden="true"
                  className="size-5 [filter:var(--halo-icon)]"
                  strokeWidth={1.5}
                />
                {unread > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-2.5 size-2 rounded-full bg-gold-bright ring-2 ring-noir-raised"
                  />
                ) : null}
              </Link>

              {/* The one pale control. A round button on small screens; from 1024px the bar's pill, with the count where an arrow would sit. */}
              <button
                ref={cartButton}
                type="button"
                onClick={() => {
                  openedCartHere.current = true;
                  cart.openCart();
                }}
                aria-label={
                  count === null ? "Cart" : `Cart, ${plural(count, "item")}`
                }
                aria-haspopup="dialog"
                className={cn(
                  "relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-paper text-gold-ink [text-shadow:none] transition-[background-color,transform] duration-200 hover:bg-[#fff] motion-safe:active:scale-[0.98]",
                  "lg:h-12 lg:w-auto lg:gap-2.5 lg:pr-3 lg:pl-6",
                )}
              >
                <ShoppingBag
                  aria-hidden="true"
                  className="size-5 shrink-0 lg:size-[1.125rem]"
                  strokeWidth={1.5}
                />
                <span className="label-roll hidden text-sm leading-[1.2] font-medium tracking-[-0.01em] lg:inline-grid">
                  <span>Cart</span>
                  <span aria-hidden="true">Cart</span>
                </span>
                {/* From 1024px the count always has its disc, so the pill keeps one width whatever the cart holds. */}
                <span
                  aria-hidden="true"
                  className="hidden h-6 min-w-6 place-items-center rounded-full bg-gold-ink px-1.5 text-xs leading-none font-medium text-gold-hi tabular-nums lg:grid"
                >
                  {countText}
                </span>
                {count ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs leading-none font-semibold text-gold-ink tabular-nums ring-2 ring-noir-raised lg:hidden",
                      GOLD_RAMP,
                    )}
                  >
                    {countText}
                  </span>
                ) : null}
              </button>

              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    className={cn(quietCircle, "grid text-fg lg:hidden")}
                    aria-label="Open menu"
                  >
                    <Menu
                      aria-hidden="true"
                      className="size-6 [filter:var(--halo-icon)]"
                      strokeWidth={1.5}
                    />
                  </button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className={cn(
                    "on-dark border-l border-hair-10 bg-noir-raised text-fg",
                    // The sheet's own close button, recoloured for the dark sheet and lined up with the lockup.
                    "[&>button:last-child]:top-3.5 [&>button:last-child]:text-fg-80 [&>button:last-child]:hover:bg-hair-10 [&>button:last-child]:hover:text-fg",
                  )}
                >
                  <div className="flex h-[4.5rem] shrink-0 items-center pr-16 pl-4">
                    <LogoLink size="sm" className="rounded-lg" />
                  </div>
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <SheetDescription className="sr-only">
                    Site navigation
                  </SheetDescription>

                  <nav
                    aria-label="Menu"
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6"
                  >
                    <ul>
                      {MAIN_NAV.map((item, index) => {
                        const active = isActive(pathname, item.href);
                        return (
                          <li
                            key={item.href}
                            className="animate-in duration-300 fill-mode-both fade-in slide-in-from-bottom-3"
                            style={{ animationDelay: `${80 + index * 35}ms` }}
                          >
                            <Link
                              href={item.href}
                              aria-current={active ? "page" : undefined}
                              onClick={() => setMenuOpen(false)}
                              className={cn(
                                "flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 font-display text-xl leading-[1.15] font-medium tracking-[-0.02em] transition-colors duration-200 2xs:text-[1.375rem]",
                                active ? "text-fg" : "text-fg-80 hover:text-fg",
                              )}
                            >
                              <span className="min-w-0 break-anywhere">
                                {item.label}
                              </span>
                              {active ? <GoldDot size={6} /> : null}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="rule-fade my-4" />
                    <ul>
                      {[
                        { label: accountLabel, href: accountHref },
                        { label: "Track an order", href: "/track-order" },
                        { label: "Contact", href: "/contact" },
                        { label: "FAQ", href: "/faq" },
                      ].map((item) => (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={
                              pathname === item.href ? "page" : undefined
                            }
                            onClick={() => setMenuOpen(false)}
                            className="flex min-h-11 items-center rounded-xl px-2 py-2 text-[0.9375rem] tracking-[-0.01em] text-fg-60 transition-colors duration-200 hover:text-gold-bright aria-[current=page]:text-fg"
                          >
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </nav>

                  <div className="shrink-0 border-t border-hair-10 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <PillLink
                      href="/shop"
                      full="always"
                      onClick={() => setMenuOpen(false)}
                    >
                      Shop the menu
                    </PillLink>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
