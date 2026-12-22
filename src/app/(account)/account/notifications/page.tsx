import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { countUnreadNotifications, listNotifications } from "@/modules/customers";
import { ACCOUNT_NOTE, AccountHeader } from "@/components/account/account-header";
import { MarkAllRead, NotificationList, type NotificationItem } from "@/components/account/notification-list";

export const metadata: Metadata = { title: "Notifications" };

const SHOWN = 100;

/** Updates about the account's orders, payments and requests, newest first. Kept for 90 days. */
export default async function AccountNotificationsPage() {
  const user = await requireUser("/account/notifications");
  const [notifications, unread] = await Promise.all([listNotifications(user.id, SHOWN), countUnreadNotifications(user.id)]);
  const items: NotificationItem[] = notifications.map((notification) => ({
    id: notification.id,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    href: notification.href,
    read: notification.readAt !== null,
    createdAt: notification.createdAt.toISOString(),
  }));

  return (
    <div className="min-w-0">
      <AccountHeader
        title="Notifications"
        lead={unread ? `You have ${unread} unread ${unread === 1 ? "notification" : "notifications"}. We keep notifications for 90 days.` : "You have read them all. We keep notifications for 90 days."}
        actions={unread ? <MarkAllRead unread={unread} /> : undefined}
      />
      <NotificationList items={items} />
      {notifications.length >= SHOWN ? <p className={`${ACCOUNT_NOTE} mt-4`}>Showing your {SHOWN} most recent notifications.</p> : null}
    </div>
  );
}
