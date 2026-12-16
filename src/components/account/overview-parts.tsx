import Link from "next/link";
import { ArrowUpRight, CakeSlice, Heart, MapPin, Search, ShoppingBag, UserRound, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { formatDateKey, formatInstant } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { UpcomingOrder } from "@/modules/account/queries";
import type { CustomerInquiryRow } from "@/modules/custom-orders";
import { EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import type { Notification } from "@/modules/customers/types";
import type { OrderListRow } from "@/modules/orders/types";
import { MediaImg } from "@/components/brand/media-image";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";

/** Pieces of the account overview. Server-rendered, plain data in. */

export function OverviewPanel({ title, href, linkLabel, children, className }: { title: string; href?: string; linkLabel?: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("flex min-w-0 flex-col rounded-card bg-white p-4 shadow-card 2xs:p-5 sm:p-6", className)}>
      <div className="mb-4 flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-h3">{title}</h2>
        {href && linkLabel ? (
          <Link href={href} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-espresso underline-offset-4 hover:underline">
            {linkLabel}
            <ArrowUpRight aria-hidden className="size-4" />
          </Link>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** A quiet line for an empty section, with an optional way forward. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}

export function LatestOrder({ order }: { order: OrderListRow }) {
  return (
    <Link href={`/account/orders/${order.id}`} className="group/latest flex min-w-0 gap-3 rounded-panel border border-line p-3 transition-colors duration-150 ease-brand hover:border-line-strong 2xs:gap-4">
      <span className="relative hidden size-16 shrink-0 overflow-hidden rounded-control bg-blush 2xs:block">
        {order.firstImage ? <MediaImg image={{ ...order.firstImage, alt: "" }} sizes="64px" fill alt="" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold break-anywhere text-espresso group-hover/latest:underline">{order.orderNumber}</span>
          <StatusBadge kind="order" status={order.status} size="sm" />
        </span>
        <span className="line-clamp-2 text-sm text-cocoa">{order.itemSummary}</span>
        <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="text-muted">Placed {formatInstant(order.placedAt, "date")}</span>
          <Money amount={order.total} className="font-semibold text-espresso" />
        </span>
      </span>
    </Link>
  );
}

export function UpcomingList({ orders }: { orders: UpcomingOrder[] }) {
  return (
    <ul className="divide-y divide-line">
      {orders.map((order) => (
        <li key={order.id} className="py-3 first:pt-0 last:pb-0">
          <Link href={`/account/orders/${order.id}`} className="group/upcoming flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-semibold text-espresso group-hover/upcoming:underline">{formatDateKey(order.scheduledDate, "short")}</span>
              <StatusBadge kind="order" status={order.status} size="sm" />
            </span>
            <span className="text-sm text-cocoa">
              {order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}
              {order.slotLabel ? `, ${order.slotLabel}` : ""} · <span className="break-anywhere">{order.orderNumber}</span>
            </span>
            <span className="line-clamp-1 text-sm text-muted">{order.itemSummary}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RequestList({ requests }: { requests: CustomerInquiryRow[] }) {
  return (
    <ul className="divide-y divide-line">
      {requests.map((request) => (
        <li key={request.id} className="py-3 first:pt-0 last:pb-0">
          <Link href={`/account/custom-orders/${request.id}`} className="group/request flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-semibold text-espresso group-hover/request:underline">{EVENT_TYPE_LABELS[request.eventType]} cake</span>
              <StatusBadge kind="inquiry" status={request.status} size="sm" />
            </span>
            <span className="text-sm text-cocoa">
              For {formatDateKey(request.eventDate, "medium")} · <span className="break-anywhere">{request.reference}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function UnreadList({ notifications }: { notifications: Notification[] }) {
  return (
    <ul className="divide-y divide-line">
      {notifications.map((notification) => (
        <li key={notification.id} className="py-3 first:pt-0 last:pb-0">
          <p className="font-medium break-anywhere text-espresso">{notification.title}</p>
          <p className="line-clamp-2 text-sm break-anywhere text-cocoa">{notification.body}</p>
          <p className="text-xs text-muted">{formatInstant(notification.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}

const QUICK_LINKS: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: "/shop", label: "Shop", hint: "Cakes, treats and drinks", icon: ShoppingBag },
  { href: "/custom-order", label: "Custom cake", hint: "Request a quotation", icon: CakeSlice },
  { href: "/account/wishlist", label: "Wishlist", hint: "Products you saved", icon: Heart },
  { href: "/account/addresses", label: "Addresses", hint: "Where we deliver to you", icon: MapPin },
  { href: "/account/profile", label: "Profile", hint: "Details and password", icon: UserRound },
  { href: "/track-order", label: "Track an order", hint: "With an order number", icon: Search },
];

export function QuickLinks() {
  return (
    <ul className="grid min-w-0 grid-cols-1 gap-2 xs:grid-cols-2 xl:grid-cols-3">
      {QUICK_LINKS.map((link) => (
        <li key={link.href} className="min-w-0">
          <Link href={link.href} className="flex min-h-11 min-w-0 items-center gap-3 rounded-panel border border-line bg-white p-3 transition-colors duration-150 ease-brand hover:border-line-strong">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-blush text-espresso">
              <link.icon className="size-[1.125rem]" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-semibold text-espresso">{link.label}</span>
              <span className="text-sm break-anywhere text-muted">{link.hint}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
