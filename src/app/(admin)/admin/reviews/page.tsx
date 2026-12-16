import type { Metadata } from "next";
import { MessageSquareText } from "lucide-react";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, readPage, type SearchParams } from "@/modules/analytics";
import { REVIEW_STATUSES, countPendingReviews, listReviewsForModeration } from "@/modules/reviews";
import { EmptyState } from "@/components/data/empty-state";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { ReviewCard } from "@/components/admin/reviews/review-card";

export const metadata: Metadata = { title: "Reviews" };

const TABS = [...REVIEW_STATUSES, "all"] as const;
type Tab = (typeof TABS)[number];

const TAB_LABELS: Record<Tab, string> = { pending: "Awaiting approval", approved: "Published", rejected: "Not published", all: "All" };

const EMPTY: Record<Tab, { title: string; description: string }> = {
  pending: { title: "No reviews waiting", description: "New reviews from customers with a completed order appear here for approval before anyone else sees them." },
  approved: { title: "No published reviews", description: "Reviews you approve appear on their product page and count towards its rating." },
  rejected: { title: "No rejected reviews", description: "Reviews you reject stay here, hidden from the shop, until you approve or delete them." },
  all: { title: "No reviews yet", description: "Customers can review a product once an order containing it has been completed." },
};

const PAGE_SIZE = 20;

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireStaff("review:moderate", "/admin/reviews");
  const params = await searchParams;
  const tab: Tab = readEnum(params, "status", TABS) ?? "pending";
  const page = readPage(params);

  const [result, pending] = await Promise.all([listReviewsForModeration({ status: tab, page, pageSize: PAGE_SIZE }), countPendingReviews()]);
  const canOpenOrders = can(user, "order:read");
  const tabHref = (value: Tab) => hrefWith("/admin/reviews", { status: value === "pending" ? undefined : value });

  return (
    <div className="min-w-0">
      <PageHeader
        title="Reviews"
        description="Only customers with a completed order can review a product, once. Nothing appears on the product page until you approve it; customers who edit a review send it back here."
      />

      <div className="grid min-w-0 gap-5">
        <LinkTabs label="Review status" tabs={TABS.map((value) => ({ href: tabHref(value), label: TAB_LABELS[value], active: value === tab, count: value === "pending" ? pending : undefined }))} />
        <p className="text-sm text-cocoa" aria-live="polite">
          {result.total === 0 ? "No reviews" : `${result.total.toLocaleString("en-NG")} ${result.total === 1 ? "review" : "reviews"}`}
          {tab === "all" ? "" : ` · ${TAB_LABELS[tab].toLowerCase()}`}
          {result.total > 1 ? ", newest first" : ""}
        </p>
        {result.items.length === 0 ? (
          <EmptyState icon={<MessageSquareText />} title={EMPTY[tab].title} description={EMPTY[tab].description} />
        ) : (
          <div className="grid min-w-0 gap-4">
            {result.items.map((review) => (
              <ReviewCard
                key={review.id}
                canOpenOrders={canOpenOrders}
                review={{
                  id: review.id,
                  productId: review.productId,
                  productName: review.productName,
                  productSlug: review.productSlug,
                  orderId: review.orderId,
                  authorName: review.authorName,
                  rating: review.rating,
                  title: review.title,
                  body: review.body,
                  status: review.status,
                  adminReply: review.adminReply,
                  repliedAt: review.repliedAt,
                  createdAt: review.createdAt,
                  updatedAt: review.updatedAt,
                }}
              />
            ))}
          </div>
        )}
        <Pagination page={result.page} pageCount={result.pageCount} makeHref={(next) => hrefWith("/admin/reviews", { status: tab === "pending" ? undefined : tab, page: next })} />
      </div>
    </div>
  );
}
