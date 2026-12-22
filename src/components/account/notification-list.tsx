"use client";

import { Bell, Check, CheckCheck, CreditCard, FileText, MessageCircle, Package, Star, UserRound, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatInstant } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { markNotifications } from "@/modules/customers/actions";
import type { NotificationType } from "@/modules/customers/types";
import { useCart } from "@/components/cart/cart-context";
import { EmptyState } from "@/components/data/empty-state";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { GoldDot } from "@/components/noir/surface";

/** A notification as the page passes it: plain data, dates as ISO strings. */
export type NotificationItem = { id: string; type: NotificationType; title: string; body: string; href: string | null; read: boolean; createdAt: string };

const ICONS: Record<NotificationType, LucideIcon> = {
  order: Package,
  payment: CreditCard,
  quotation: FileText,
  inquiry: MessageCircle,
  review: Star,
  account: UserRound,
};

/** Only same-site paths are followed. */
function safeHref(href: string | null): string | null {
  return href && href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") ? href : null;
}

export function MarkAllRead({ unread }: { unread: number }) {
  const router = useRouter();
  const { refresh } = useCart();
  const [pending, start] = useTransition();
  if (unread === 0) return null;
  return (
    <Button
      variant="secondary"
      loading={pending}
      onClick={() =>
        start(async () => {
          const result = await markNotifications({});
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success("All notifications marked as read");
          router.refresh();
          void refresh();
        })
      }
    >
      <CheckCheck aria-hidden />
      Mark all as read
    </Button>
  );
}

function Row({ item }: { item: NotificationItem }) {
  const router = useRouter();
  const { refresh } = useCart();
  const [pending, start] = useTransition();
  // Read on the server (e.g. after "Mark all as read"), or marked here before the page reloads.
  const [markedHere, setRead] = useState(false);
  const read = item.read || markedHere;
  const href = safeHref(item.href);
  const Icon = ICONS[item.type] ?? Bell;

  const mark = async (): Promise<boolean> => {
    const result = await markNotifications({ ids: [item.id] });
    if (!result.ok) {
      toast.error(result.message);
      return false;
    }
    setRead(true);
    void refresh();
    return true;
  };

  const open = () =>
    start(async () => {
      // Opening a notification counts as reading it; if marking fails, still go where it points.
      if (!read) await mark();
      if (href) router.push(href);
    });

  return (
    <li className={cn("flex min-w-0 gap-3 rounded-2xl border bg-noir-raised p-4 2xs:gap-4 sm:p-5", read ? "border-hair-10" : "border-hair-gold-soft")}>
      <span aria-hidden className={cn("hidden size-10 shrink-0 place-items-center rounded-full border 2xs:grid", read ? "border-hair-10 bg-noir-sunken text-fg-60" : "border-hair-gold-soft bg-noir-tile text-gold-bright")}>
        <Icon className="size-[1.125rem]" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className={cn("min-w-0 break-anywhere", read ? "text-fg-80" : "font-medium text-fg")}>
            {read ? null : (
              <>
                <GoldDot className="mr-2 align-middle" />
                <span className="sr-only">Unread: </span>
              </>
            )}
            {item.title}
          </p>
          <time dateTime={item.createdAt} className="shrink-0 text-sm text-fg-60">
            {formatInstant(item.createdAt)}
          </time>
        </div>
        {item.body ? <p className="mt-1 break-anywhere text-fg-60">{item.body}</p> : null}
        <div className="mt-3 flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
          {href ? (
            <Button variant="secondary" size="sm" className="min-h-11" onClick={open} loading={pending}>
              View
            </Button>
          ) : null}
          {!read ? (
            <Button
              variant="soft"
              size="sm"
              className="min-h-11"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  if (await mark()) router.refresh();
                })
              }
            >
              <Check aria-hidden />
              Mark as read
            </Button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function NotificationList({ items }: { items: NotificationItem[] }) {
  if (items.length === 0) {
    return <EmptyState icon={<Bell />} title="No notifications" description="We let you know here when an order moves along, a payment arrives or we reply to a custom request." />;
  }
  return (
    <ul aria-label="Notifications" className="grid min-w-0 gap-3">
      {items.map((item) => (
        <Row key={item.id} item={item} />
      ))}
    </ul>
  );
}
