import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getEmailState, listUpcomingOrdersForCustomer } from "@/modules/account/queries";
import { OPEN_INQUIRY_STATUSES, listInquiriesForCustomer } from "@/modules/custom-orders";
import { countUnreadNotifications, listNotifications } from "@/modules/customers";
import { listOrdersForCustomer } from "@/modules/orders";
import { AccountHeader } from "@/components/account/account-header";
import { LatestOrder, OverviewPanel, QuickLinks, Quiet, RequestList, UnreadList, UpcomingList } from "@/components/account/overview-parts";
import { VerifyEmailNotice } from "@/components/account/resend-verification";
import { StatTile } from "@/components/data/stat-tile";
import { PillLink } from "@/components/noir/pill-button";

// The layout's title template applies to child segments only, not to the page beside it.
export const metadata: Metadata = { title: { absolute: "Overview | Your account | Jhoko Cakes" } };

/** The account's front page: the latest order, what is coming up, open requests and unread updates. */
export default async function AccountOverviewPage() {
  const user = await requireUser("/account");
  const [emailState, orders, upcoming, requests, unread, recent] = await Promise.all([
    getEmailState(user.id),
    listOrdersForCustomer(user.id, { page: 1, pageSize: 1 }),
    listUpcomingOrdersForCustomer(user.id, 20),
    listInquiriesForCustomer(user.id),
    countUnreadNotifications(user.id),
    listNotifications(user.id, 10),
  ]);

  const latest = orders.items[0] ?? null;
  const openRequests = requests.filter((request) => OPEN_INQUIRY_STATUSES.includes(request.status));
  const unreadItems = recent.filter((notification) => notification.readAt === null).slice(0, 3);
  const email = emailState?.email ?? user.email;
  const verified = emailState?.emailVerified ?? user.emailVerified;
  const firstName = user.name.trim().split(/\s+/)[0] || "there";

  return (
    <div className="min-w-0">
      <AccountHeader title={`Hello, ${firstName}`} lead="Your latest order, what is coming up, your custom requests and new updates." />

      <div className="grid min-w-0 gap-5 sm:gap-6">
        {verified ? null : <VerifyEmailNotice email={email} />}

        <div className="grid min-w-0 grid-cols-1 gap-3 2xs:grid-cols-2 lg:grid-cols-4">
          <StatTile label="Orders" value={orders.total.toLocaleString("en-NG")} hint="placed so far" href="/account/orders" />
          <StatTile label="Coming up" value={upcoming.length.toLocaleString("en-NG")} hint={upcoming.length === 1 ? "order on its way" : "orders on their way"} href="/account/orders" />
          <StatTile label="Custom requests" value={openRequests.length.toLocaleString("en-NG")} hint="in progress" href="/account/custom-orders" />
          <StatTile label="Notifications" value={unread.toLocaleString("en-NG")} hint="unread" tone={unread ? "warning" : "neutral"} href="/account/notifications" />
        </div>

        <div className="grid min-w-0 gap-5 sm:gap-6 min-[50.625rem]:grid-cols-2">
          <OverviewPanel title="Latest order" href={latest ? "/account/orders" : undefined} linkLabel="All orders">
            {latest ? (
              <LatestOrder order={latest} />
            ) : (
              <div className="grid justify-items-start gap-4">
                <Quiet>You have not placed an order yet.</Quiet>
                <PillLink href="/shop">Browse the shop</PillLink>
              </div>
            )}
          </OverviewPanel>

          <OverviewPanel title="Coming up" href={upcoming.length > 3 ? "/account/orders" : undefined} linkLabel={upcoming.length > 3 ? `${upcoming.length - 3} more` : undefined}>
            {upcoming.length ? <UpcomingList orders={upcoming.slice(0, 3)} /> : <Quiet>No confirmed orders are due. Orders appear here once they are confirmed, until the day they reach you.</Quiet>}
          </OverviewPanel>

          <OverviewPanel title="Custom requests" href="/account/custom-orders" linkLabel={requests.length ? "All requests" : undefined}>
            {openRequests.length ? (
              <RequestList requests={openRequests.slice(0, 3)} />
            ) : (
              <div className="grid justify-items-start gap-4">
                <Quiet>{requests.length ? "None of your requests are in progress." : "Tell us about the cake you want and we will send you a quotation."}</Quiet>
                <PillLink href="/custom-order" variant="outline">
                  New request
                </PillLink>
              </div>
            )}
          </OverviewPanel>

          <OverviewPanel title="Unread notifications" href="/account/notifications" linkLabel="All notifications">
            {unreadItems.length ? <UnreadList notifications={unreadItems} /> : <Quiet>You have read all your notifications.</Quiet>}
          </OverviewPanel>
        </div>

        <OverviewPanel title="Shortcuts">
          <QuickLinks />
        </OverviewPanel>
      </div>
    </div>
  );
}
