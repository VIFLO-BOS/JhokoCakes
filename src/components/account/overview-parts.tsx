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
import { ACCOUNT_PANEL, ACCOUNT_WELL } from "@/components/account/account-header";
import { MediaImg } from "@/components/brand/media-image";
import { Money } from "@/components/data/money";
import { StatusBadge } from "@/components/data/status-badge";
import { GoldDot } from "@/components/noir/surface";

/** Pieces of the account overview. Server-rendered, plain data in. */

export function OverviewPanel({ title, href, linkLabel, children, className }: { title: string; href?: string; linkLabel?: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn(ACCOUNT_PANEL, "flex flex-col", className)}>
      <div className="mb-4 flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-item-title text-fg">{title}</h2>
        {href && linkLabel ? (
          <Link href={href} className="-mr-1 inline-flex min-h-11 items-center gap-1 rounded-full px-1 text-fg-60 transition-colors duration-200 hover:text-gold-bright">
            {linkLabel}
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** A quiet line for an empty section, with an optional way forward. */
export function Quiet({ children }: { children: ReactNode }) {
  return <p className="max-w-[46ch] text-fg-60">{children}</p>;
}

/** A row that opens a record: a well whose hairline turns gold on hover. */
const ROW_LINK = "group/row flex min-w-0 rounded-lg transition-colors duration-200 hover:border-hair-gold-soft";

export function LatestOrder({ order }: { order: OrderListRow }) {
  return (
    <Link href={`/account/orders/${order.id}`} className={cn(ACCOUNT_WELL, ROW_LINK, "gap-3 p-3 2xs:gap-4")}>
      <span className="relative hidden size-16 shrink-0 overflow-hidden rounded-lg border border-hair-10 bg-noir-tile 2xs:block">
        {order.firstImage ? <MediaImg image={{ ...order.firstImage, alt: "" }} sizes="64px" fill alt="" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium break-anywhere text-fg group-hover/row:text-gold-light">{order.orderNumber}</span>
          <StatusBadge kind="order" status={order.status} size="sm" />
        </span>
        <span className="line-clamp-2 text-fg-80">{order.itemSummary}</span>
        <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-sm text-fg-60">Placed {formatInstant(order.placedAt, "date")}</span>
          <Money amount={order.total} className="font-medium text-fg" />
        </span>
      </span>
    </Link>
  );
}

export function UpcomingList({ orders }: { orders: UpcomingOrder[] }) {
  return (
    <ul className="divide-y divide-hair-10">
      {orders.map((order) => (
        <li key={order.id} className="py-3 first:pt-0 last:pb-0">
          <Link href={`/account/orders/${order.id}`} className="group/row flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-medium text-fg transition-colors duration-200 group-hover/row:text-gold-light">{formatDateKey(order.scheduledDate, "short")}</span>
              <StatusBadge kind="order" status={order.status} size="sm" />
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-fg-80">
              <span>
                {order.fulfilmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}
                {order.slotLabel ? `, ${order.slotLabel}` : ""}
              </span>
              <GoldDot size={4} />
              <span className="break-anywhere">{order.orderNumber}</span>
            </span>
            <span className="line-clamp-1 text-sm text-fg-60">{order.itemSummary}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function RequestList({ requests }: { requests: CustomerInquiryRow[] }) {
  return (
    <ul className="divide-y divide-hair-10">
      {requests.map((request) => (
        <li key={request.id} className="py-3 first:pt-0 last:pb-0">
          <Link href={`/account/custom-orders/${request.id}`} className="group/row flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-medium text-fg transition-colors duration-200 group-hover/row:text-gold-light">{EVENT_TYPE_LABELS[request.eventType]} cake</span>
              <StatusBadge kind="inquiry" status={request.status} size="sm" />
            </span>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-fg-80">
              <span>For {formatDateKey(request.eventDate, "medium")}</span>
              <GoldDot size={4} />
              <span className="break-anywhere">{request.reference}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function UnreadList({ notifications }: { notifications: Notification[] }) {
  return (
    <ul className="divide-y divide-hair-10">
      {notifications.map((notification) => (
        <li key={notification.id} className="py-3 first:pt-0 last:pb-0">
          <p className="font-medium break-anywhere text-fg">{notification.title}</p>
          <p className="mt-0.5 line-clamp-2 break-anywhere text-fg-80">{notification.body}</p>
          <p className="mt-1 text-sm text-fg-60">{formatInstant(notification.createdAt)}</p>
        </li>
      ))}
    </ul>
  );
}

const QUICK_LINKS: { href: string; label: string; hint: string; icon: LucideIcon }[] = [
  { href: "/shop", label: "Shop", hint: "Cakes, small chops and drinks", icon: ShoppingBag },
  { href: "/custom-order", label: "Custom cake", hint: "Ask for a quotation", icon: CakeSlice },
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
          <Link href={link.href} className={cn(ACCOUNT_WELL, ROW_LINK, "min-h-11 items-center gap-3 p-3")}>
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border border-hair-gold-soft bg-noir-tile text-gold-bright">
              <link.icon className="size-[1.125rem]" strokeWidth={1.75} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-medium text-fg transition-colors duration-200 group-hover/row:text-gold-light">{link.label}</span>
              <span className="text-sm break-anywhere text-fg-60">{link.hint}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
