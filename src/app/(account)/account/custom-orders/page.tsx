import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { OPEN_INQUIRY_STATUSES, listInquiriesForCustomer } from "@/modules/custom-orders";
import { ACCOUNT_NOTE, AccountHeader } from "@/components/account/account-header";
import { RequestsTable } from "@/components/account/requests-table";
import { PillLink } from "@/components/noir/pill-button";

export const metadata: Metadata = { title: "Custom orders" };

/** The account's custom cake requests (ARCHITECTURE §11), newest first. */
export default async function AccountCustomOrdersPage() {
  const user = await requireUser("/account/custom-orders");
  const requests = await listInquiriesForCustomer(user.id);
  const open = requests.filter((request) => OPEN_INQUIRY_STATUSES.includes(request.status)).length;

  return (
    <div className="min-w-0">
      <AccountHeader
        title="Custom orders"
        lead="Your custom cake requests: what you sent, our messages, quotations and the orders they became."
        actions={requests.length ? <PillLink href="/custom-order">New request</PillLink> : undefined}
      />
      {requests.length ? (
        <p className={`${ACCOUNT_NOTE} mb-4`}>
          {requests.length.toLocaleString("en-NG")} {requests.length === 1 ? "request" : "requests"}
          {open ? `, ${open} in progress` : ""}
        </p>
      ) : null}
      <RequestsTable rows={requests} />
      {requests.length >= 100 ? <p className={`${ACCOUNT_NOTE} mt-4`}>Showing your 100 most recent requests. Contact us for anything older.</p> : null}
    </div>
  );
}
