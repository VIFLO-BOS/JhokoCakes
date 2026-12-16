import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { formatInstant, formatRelative } from "@/lib/dates";
import { formatPhone, whatsappNumber } from "@/lib/phone";
import { pluralise } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { getCurrentUserFresh, requireStaff } from "@/server/auth/session";
import { hrefWith, readPage, type SearchParams } from "@/modules/analytics";
import { getCustomerForStaff, listCustomerOrdersForStaff } from "@/modules/customers/staff";
import { DefinitionList, type DefinitionItem } from "@/components/data/definition-list";
import { Money } from "@/components/data/money";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { StatTile } from "@/components/data/stat-tile";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelHeader } from "@/components/ui/card";
import { AdminNotes } from "@/components/admin/customers/admin-notes";
import { CustomerOrdersTable } from "@/components/admin/customers/customer-orders-table";

type Params = Promise<{ id: string }>;

/** One read per request, shared by the metadata and the page. */
const loadCustomer = cache((id: string) => getCustomerForStaff(id));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUserFresh();
  if (!can(user, "customer:read")) return { title: "Customer" };
  const customer = await loadCustomer(id);
  return { title: customer ? customer.name : "Customer not found" };
}

const linkClasses = "w-fit max-w-full break-anywhere text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso";

export default async function AdminCustomerPage({ params, searchParams }: { params: Params; searchParams: Promise<SearchParams> }) {
  const { id } = await params;
  const user = await requireStaff("customer:read", `/admin/customers/${encodeURIComponent(id)}`);
  const customer = await loadCustomer(id);
  if (!customer) notFound();
  const page = readPage(await searchParams);
  const orders = await listCustomerOrdersForStaff(customer.id, { page });
  const canWrite = can(user, "customer:write");

  const phone = customer.phone ?? customer.lastOrderPhone;
  const account: DefinitionItem[] = [
    {
      label: "Email",
      value: (
        <span className="flex min-w-0 flex-col items-start gap-1">
          <a href={`mailto:${customer.email}`} className={linkClasses}>
            {customer.email}
          </a>
          {customer.emailVerified ? (
            <Badge tone="success" size="sm">
              Confirmed
            </Badge>
          ) : (
            <Badge tone="warning" size="sm">
              Not confirmed yet
            </Badge>
          )}
        </span>
      ),
    },
    {
      label: "Phone",
      value: phone ? (
        <span className="flex min-w-0 flex-col items-start">
          <span className="flex min-w-0 flex-wrap gap-x-3">
            <a href={`tel:${phone}`} className={linkClasses}>
              {formatPhone(phone)}
            </a>
            <a href={`https://wa.me/${whatsappNumber(phone)}`} target="_blank" rel="noreferrer" className={linkClasses}>
              WhatsApp
            </a>
          </span>
          {customer.phone ? null : <span className="text-xs text-muted">From their latest order; not saved on their profile.</span>}
        </span>
      ) : (
        <span className="text-muted">Not given</span>
      ),
    },
    { label: "Marketing emails", value: customer.marketingOptIn ? "Agreed to receive them" : "Not agreed" },
    { label: "Joined", value: `${formatInstant(customer.joinedAt)} (${formatRelative(customer.joinedAt)})` },
  ];
  if (customer.banned) account.push({ label: "Access", value: <Badge tone="danger" size="sm">Blocked from signing in</Badge> });

  const notes = customer.notes.map((note) => ({ id: note.id, text: note.text, authorName: note.authorName, createdAt: new Date(note.createdAt).toISOString() }));

  return (
    <div className="min-w-0">
      <PageHeader eyebrow="Customer" title={customer.name} description={`Customer since ${formatInstant(customer.joinedAt, "date")}.`} backHref="/admin/customers" backLabel="All customers" />

      <div className="grid min-w-0 gap-6">
        <section aria-label="Order figures" className="grid min-w-0 gap-3 xs:grid-cols-2 xl:grid-cols-4">
          <StatTile label="Orders placed" value={customer.stats.orderCount.toLocaleString("en-NG")} hint="Paid or not" />
          <StatTile label="Paid orders" value={customer.stats.paidOrders.toLocaleString("en-NG")} hint="With money received" />
          <StatTile label="Spent" value={<Money amount={customer.stats.spent} />} hint="Received on paid orders, less refunds" />
          <StatTile
            label="Last order"
            value={customer.stats.lastOrderAt ? formatInstant(customer.stats.lastOrderAt, "date") : "Never"}
            hint={customer.stats.firstOrderAt ? `First on ${formatInstant(customer.stats.firstOrderAt, "date")}` : "No orders yet"}
          />
        </section>

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
          {/* ── Account first in reading order; the right-hand column from 1024px ── */}
          <div className="grid min-w-0 content-start gap-6 lg:col-start-2 lg:row-start-1">
            <Panel>
              <PanelHeader title="Account" />
              <DefinitionList items={account} />
            </Panel>

            <Panel>
              <PanelHeader title="Saved addresses" description={customer.addresses.length ? pluralise(customer.addresses.length, "address", "addresses") : undefined} />
              {customer.addresses.length === 0 ? (
                <p className="text-sm text-muted">No addresses saved.</p>
              ) : (
                <ul className="grid min-w-0 gap-3">
                  {customer.addresses.map((address) => (
                    <li key={address.id} className="min-w-0 rounded-control border border-line p-3.5 text-sm">
                      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold break-anywhere text-espresso">{address.label || "Address"}</p>
                        {address.isDefault ? (
                          <Badge tone="champagne" size="sm">
                            Default
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-1 break-anywhere text-cocoa">
                        {address.recipientName}, {formatPhone(address.recipientPhone)}
                      </p>
                      <p className="break-anywhere text-cocoa">{[address.line1, address.line2, address.city, address.state].filter(Boolean).join(", ")}</p>
                      {address.landmark ? <p className="break-anywhere text-muted">Landmark: {address.landmark}</p> : null}
                      {address.instructions ? <p className="break-anywhere text-muted">Instructions: {address.instructions}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {/* ── Main column (left from 1024px) ── */}
          <div className="grid min-w-0 content-start gap-6 lg:col-start-1 lg:row-start-1">
            <Panel>
              <PanelHeader title="Orders" description={orders.total ? `${pluralise(orders.total, "order")} placed with this account, newest first.` : undefined} />
              <CustomerOrdersTable rows={orders.items} />
              {orders.pageCount > 1 ? (
                <div className="mt-4">
                  <Pagination page={orders.page} pageCount={orders.pageCount} makeHref={(next) => hrefWith(`/admin/customers/${customer.id}`, { page: next })} />
                </div>
              ) : null}
            </Panel>

            <Panel>
              <PanelHeader title="Staff notes" description="Never shown to the customer. Adding or deleting a note is recorded in the audit log." />
              <AdminNotes userId={customer.id} customerName={customer.name} notes={notes} canWrite={canWrite} />
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
