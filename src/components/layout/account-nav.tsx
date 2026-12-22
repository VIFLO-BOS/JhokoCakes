"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CakeSlice, CreditCard, Heart, LayoutGrid, MapPin, Package, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { GoldDot } from "@/components/noir/surface";
import { PillScroller } from "@/components/shop/pill-scroller";

/**
 * Account sections as a row of ghost pills: it scrolls sideways on narrow screens (running to the
 * screen's edges, with the current pill brought into view) and wraps from 1024px. The current
 * section is marked three ways, as in the shop's category strip: a gold hairline with a lighter
 * fill, a heavier label, and the navigation's small dot under the label.
 */

export const ACCOUNT_NAV: { label: string; href: string; icon: LucideIcon; exact?: boolean }[] = [
  { label: "Overview", href: "/account", icon: LayoutGrid, exact: true },
  { label: "Orders", href: "/account/orders", icon: Package },
  { label: "Custom orders", href: "/account/custom-orders", icon: CakeSlice },
  { label: "Wishlist", href: "/account/wishlist", icon: Heart },
  { label: "Addresses", href: "/account/addresses", icon: MapPin },
  { label: "Payments", href: "/account/payments", icon: CreditCard },
  { label: "Notifications", href: "/account/notifications", icon: Bell },
  { label: "Profile", href: "/account/profile", icon: UserRound },
];

export function AccountNav({ unread = 0, className }: { unread?: number; className?: string }) {
  const pathname = usePathname();
  const active = (item: (typeof ACCOUNT_NAV)[number]) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  const current = ACCOUNT_NAV.find(active)?.href ?? "";

  return (
    <nav aria-label="Account" className={className}>
      <PillScroller
        activeKey={current}
        className="scroll-x mx-[calc(var(--gutter)*-1)] gap-2 px-(--gutter) py-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
      >
        {ACCOUNT_NAV.map((item) => {
          const on = active(item);
          return (
            <li key={item.href} className="shrink-0 snap-start">
              <Link
                href={item.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-base whitespace-nowrap transition-colors duration-200",
                  on ? "border-hair-gold bg-noir-tile font-medium text-fg" : "border-hair-16 text-fg-80 hover:border-hair-gold-soft hover:text-fg",
                )}
              >
                <item.icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                {item.label}
                {item.href === "/account/notifications" && unread > 0 ? (
                  <span className="grid min-w-6 place-items-center rounded-full border border-hair-gold bg-noir-sunken px-1.5 text-sm leading-[1.375rem] font-medium text-gold-light">
                    {unread}
                    <span className="sr-only"> unread</span>
                  </span>
                ) : null}
                {on ? <GoldDot size={4} className="absolute bottom-1 left-1/2 -translate-x-1/2" /> : null}
              </Link>
            </li>
          );
        })}
      </PillScroller>
    </nav>
  );
}
