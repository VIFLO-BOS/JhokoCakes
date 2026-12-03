"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CakeSlice, CreditCard, Heart, LayoutGrid, MapPin, Package, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { SignOutButton } from "@/components/layout/sign-out-button";

/**
 * Account area navigation: a horizontally scrollable row of tabs on small screens,
 * a sidebar from `lg` up.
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

export function AccountNav({ unread = 0 }: { unread?: number }) {
  const pathname = usePathname();
  const active = (item: (typeof ACCOUNT_NAV)[number]) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  return (
    <nav aria-label="Account">
      {/* Small screens: tabs */}
      <ul className="scroll-x -mx-3 gap-1.5 px-3 pb-1 lg:hidden">
        {ACCOUNT_NAV.map((item) => (
          <li key={item.href} className="shrink-0 snap-start">
            <Link
              href={item.href}
              aria-current={active(item) ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.9375rem] font-medium transition-colors",
                active(item) ? "border-deep bg-deep text-ivory" : "border-line-strong bg-white text-espresso hover:bg-ivory-deep",
              )}
            >
              {item.label}
              {item.href === "/account/notifications" && unread > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[0.6875rem] font-semibold leading-5 text-white">{unread}</span> : null}
            </Link>
          </li>
        ))}
      </ul>

      {/* Large screens: sidebar */}
      <div className="hidden rounded-panel border border-line bg-white p-2 lg:block">
        <ul className="flex flex-col gap-0.5">
          {ACCOUNT_NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active(item) ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-control px-3 text-[0.9375rem] font-medium transition-colors",
                  active(item) ? "bg-blush text-espresso" : "text-cocoa hover:bg-ivory-deep hover:text-espresso",
                )}
              >
                <item.icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
                <span className="flex-1">{item.label}</span>
                {item.href === "/account/notifications" && unread > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[0.6875rem] font-semibold leading-5 text-white">{unread}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-2 border-t border-line px-3 py-3">
          <SignOutButton />
        </div>
      </div>
    </nav>
  );
}
