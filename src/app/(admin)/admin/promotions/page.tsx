import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, readPage, readParam, type SearchParams } from "@/modules/analytics";
import { couponState, listCoupons, type CouponState } from "@/modules/promotions";
import { PageHeader } from "@/components/data/page-header";
import { Pagination } from "@/components/data/pagination";
import { SearchInput } from "@/components/data/search-input";
import { buttonVariants } from "@/components/ui/button";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { CouponsTable, type CouponListRow } from "@/components/admin/promotions/coupons-table";

export const metadata: Metadata = { title: "Promotions" };

const TABS = ["all", "active", "scheduled", "expired", "exhausted", "inactive"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABELS: Record<Tab, string> = { all: "All", active: "Active", scheduled: "Scheduled", expired: "Expired", exhausted: "Used up", inactive: "Off" };
const PAGE_SIZE = 20;

export default async function AdminPromotionsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaff("promotion:manage", "/admin/promotions");
  const params = await searchParams;
  const tab: Tab = readEnum(params, "state", TABS) ?? "all";
  const q = readParam(params, "q").slice(0, 60).toLowerCase();
  const requestedPage = readPage(params);

  const now = new Date();
  const coupons: CouponListRow[] = (await listCoupons()).map((coupon) => ({ ...coupon, state: couponState(coupon, now) }));
  const counts = coupons.reduce<Partial<Record<CouponState, number>>>((all, coupon) => ({ ...all, [coupon.state]: (all[coupon.state] ?? 0) + 1 }), {});
  const matching = coupons.filter(
    (coupon) => (tab === "all" || coupon.state === tab) && (!q || `${coupon.code} ${coupon.description} ${coupon.campaign}`.toLowerCase().includes(q)),
  );
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const page = Math.min(requestedPage, pageCount);
  const rows = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const base = { q: q || undefined };

  return (
    <div className="min-w-0">
      <PageHeader
        title="Promotions"
        description="Promo codes customers enter in their cart. The server checks every rule again when the order is placed, and counts each use against the limits."
        actions={
          <Link href="/admin/promotions/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            New coupon
          </Link>
        }
      />

      <div className="grid min-w-0 gap-5">
        <LinkTabs
          label="Coupon state"
          tabs={TABS.map((value) => ({
            href: hrefWith("/admin/promotions", { ...base, state: value === "all" ? undefined : value }),
            label: TAB_LABELS[value],
            active: value === tab,
            count: value === "active" ? counts.active : undefined,
          }))}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm font-medium text-espresso" aria-hidden="true">
            Search
          </span>
          <SearchInput placeholder="Search by code, description or campaign" />
        </div>
        <p className="text-sm text-cocoa" aria-live="polite">
          {matching.length === 0 ? "No coupons" : `${matching.length.toLocaleString("en-NG")} ${matching.length === 1 ? "coupon" : "coupons"}`}
          {tab === "all" ? "" : ` · ${TAB_LABELS[tab].toLowerCase()}`}
          {q ? " matching the search" : ""}
        </p>
        <CouponsTable rows={rows} filtered={Boolean(q) || tab !== "all"} />
        <p className="text-sm text-muted">
          Uses count orders that are paid or still awaiting payment; a use is given back when its order expires or is cancelled. Dates and times are Lagos time.
        </p>
        <Pagination page={page} pageCount={pageCount} makeHref={(next) => hrefWith("/admin/promotions", { ...base, state: tab === "all" ? undefined : tab, page: next })} />
      </div>
    </div>
  );
}
