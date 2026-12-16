import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { OPEN_INQUIRY_STATUSES, listInquiriesForCustomer } from "@/modules/custom-orders";
import { RequestsTable } from "@/components/account/requests-table";
import { ArrowLink } from "@/components/brand/arrow-button";
import { PageHeader } from "@/components/data/page-header";

export const metadata: Metadata = { title: "Custom orders" };

/** The account's custom cake requests (ARCHITECTURE §11), newest first. */
export default async function AccountCustomOrdersPage() {
  const user = await requireUser("/account/custom-orders");
  const requests = await listInquiriesForCustomer(user.id);
  const open = requests.filter((request) => OPEN_INQUIRY_STATUSES.includes(request.status)).length;

  return (
    <div className="min-w-0">
      <PageHeader
        title="Custom orders"
        description="Your requests for celebration cakes: the brief you sent, our conversation, quotations and the orders they became."
        actions={requests.length ? <ArrowLink href="/custom-order">New request</ArrowLink> : undefined}
      />
      {requests.length ? (
        <p className="mb-4 text-sm text-muted">
          {requests.length.toLocaleString("en-NG")} {requests.length === 1 ? "request" : "requests"}
          {open ? ` · ${open} in progress` : ""}
        </p>
      ) : null}
      <RequestsTable rows={requests} />
      {requests.length >= 100 ? <p className="mt-4 text-sm text-muted">Showing your 100 most recent requests. Contact us for anything older.</p> : null}
    </div>
  );
}
