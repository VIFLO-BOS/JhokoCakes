import type { Metadata } from "next";
import { pluralise } from "@/lib/utils";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import {
  CONTACT_MESSAGE_VIEWS,
  countContactMessagesByStatus,
  countNewsletterSubscribers,
  listContactMessagesForStaff,
  listNewsletterSubscribersForStaff,
} from "@/modules/content/staff-queries";
import { FilterSelect } from "@/components/data/filter-select";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { SearchInput } from "@/components/data/search-input";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { MessageList } from "@/components/admin/messages/message-list";
import { SubscribersTable } from "@/components/admin/messages/subscribers-table";

export const metadata: Metadata = { title: "Messages" };

const SECTIONS = ["contact", "newsletter"] as const;
type Section = (typeof SECTIONS)[number];

const VIEW_OPTIONS = [
  { value: "new", label: "New only" },
  { value: "read", label: "Read" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "Everything" },
];

const SUBSCRIPTION_OPTIONS = [
  { value: "subscribed", label: "Subscribed" },
  { value: "unsubscribed", label: "Unsubscribed" },
];

export default async function AdminMessagesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff("message:read", "/admin/messages");
  const params = await searchParams;
  const section: Section = readEnum(params, "tab", SECTIONS) ?? "contact";
  const q = readParam(params, "q");
  const page = readPage(params);

  const [messageCounts, subscriberCounts] = await Promise.all([countContactMessagesByStatus(), countNewsletterSubscribers()]);
  const tabs = [
    { href: "/admin/messages", label: "Contact form", active: section === "contact", count: messageCounts.new },
    { href: hrefWith("/admin/messages", { tab: "newsletter" }), label: "Newsletter", active: section === "newsletter" },
  ];

  return (
    <div className="min-w-0">
      <PageHeader title="Messages" description="What visitors send through the contact page, and who has joined the newsletter." />
      <div className="grid min-w-0 gap-5">
        <LinkTabs label="Messages sections" tabs={tabs} />
        {section === "contact" ? <ContactSection params={params} q={q} page={page} counts={messageCounts} /> : <NewsletterSection params={params} q={q} page={page} counts={subscriberCounts} />}
      </div>
    </div>
  );
}

async function ContactSection({ params, q, page, counts }: { params: SearchParams; q: string; page: number; counts: Awaited<ReturnType<typeof countContactMessagesByStatus>> }) {
  const view = readEnum(params, "status", CONTACT_MESSAGE_VIEWS) ?? "inbox";
  const result = await listContactMessagesForStaff({ view, query: q, page });
  const base = { status: view === "inbox" ? undefined : view, q };

  return (
    <section aria-label="Contact form messages" className="grid min-w-0 gap-5">
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_16rem] md:items-end">
        <SearchInput placeholder="Search names, emails, phones and messages" />
        <FilterSelect paramName="status" label="Show" options={VIEW_OPTIONS} allLabel="Inbox (new and read)" />
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {result.total === 0 ? "No messages" : pluralise(result.total, "message")}
        {` · ${pluralise(counts.new, "new message")}, ${counts.read.toLocaleString("en-NG")} read, ${counts.archived.toLocaleString("en-NG")} archived in total`}
      </p>
      <MessageList messages={result.items} filtered={Boolean(q) || view !== "inbox"} />
      <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/messages", { ...base, page: next })} />
    </section>
  );
}

async function NewsletterSection({ params, q, page, counts }: { params: SearchParams; q: string; page: number; counts: Awaited<ReturnType<typeof countNewsletterSubscribers>> }) {
  const status = readEnum(params, "subscription", ["subscribed", "unsubscribed"] as const);
  const result = await listNewsletterSubscribersForStaff({ status, query: q, page });
  const base = { tab: "newsletter", subscription: status, q };

  return (
    <section aria-label="Newsletter subscribers" className="grid min-w-0 gap-5">
      <p className="max-w-2xl text-sm text-cocoa">
        Read only. People join from the site and can leave with the unsubscribe link in every newsletter email, so the list is never edited by hand.
      </p>
      <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_16rem] md:items-end">
        <SearchInput placeholder="Search by email" />
        <FilterSelect paramName="subscription" label="Status" options={SUBSCRIPTION_OPTIONS} allLabel="Everyone" />
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {result.total === 0 ? "No addresses" : pluralise(result.total, "address", "addresses")}
        {` · ${counts.subscribed.toLocaleString("en-NG")} subscribed, ${counts.unsubscribed.toLocaleString("en-NG")} unsubscribed in total`}
      </p>
      <SubscribersTable rows={result.items} filtered={Boolean(q || status)} />
      <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/messages", { ...base, page: next })} />
    </section>
  );
}
