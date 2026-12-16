import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { can } from "@/server/auth/permissions";
import { getCurrentUserFresh, requireStaff } from "@/server/auth/session";
import { hrefWith, readEnum, type SearchParams } from "@/modules/analytics";
import { listCategories, listProductOptions } from "@/modules/catalog";
import { couponState, getCoupon, listCouponUsage, type CouponRecord } from "@/modules/promotions";
import { PageHeader } from "@/components/data/page-header";
import { StatusBadge } from "@/components/data/status-badge";
import { DefinitionList } from "@/components/data/definition-list";
import { Money } from "@/components/data/money";
import { Panel } from "@/components/ui/card";
import { LinkTabs } from "@/components/admin/catalog/shared";
import { CouponActions } from "@/components/admin/promotions/coupon-actions";
import { CouponForm } from "@/components/admin/promotions/coupon-form";
import { CouponUsageTable } from "@/components/admin/promotions/coupon-usage-table";
import { discountLabel, scopeLabel, usesLabel, validityLines } from "@/components/admin/promotions/coupon-format";

const USAGE_LIMIT = 100;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> };

/** One read per request, shared by the metadata and the page. */
const loadCoupon = cache((id: string) => getCoupon(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const user = await getCurrentUserFresh();
  if (!can(user, "promotion:manage")) return { title: "Coupon" };
  const coupon = await loadCoupon(id);
  return { title: coupon ? `Coupon ${coupon.code}` : "Coupon not found" };
}

export default async function CouponPage({ params, searchParams }: Props) {
  const { id } = await params;
  const user = await requireStaff("promotion:manage", `/admin/promotions/${id}`);
  const coupon = await loadCoupon(id);
  if (!coupon) notFound();
  const tab = readEnum(await searchParams, "tab", ["usage"] as const) ?? "settings";
  const state = couponState(coupon);
  const { from, to } = validityLines(coupon);

  return (
    <div className="min-w-0">
      <PageHeader
        title={<span className="tracking-wide">{coupon.code}</span>}
        eyebrow="Coupon"
        backHref="/admin/promotions"
        backLabel="All promotions"
        description={coupon.description || undefined}
        actions={<CouponActions id={coupon.id} code={coupon.code} isActive={coupon.isActive} usedCount={coupon.usedCount} afterDelete="/admin/promotions" labelledDelete />}
      />

      <div className="grid min-w-0 gap-5">
        <Panel>
          <DefinitionList
            columns={2}
            items={[
              { label: "State", value: <StatusBadge kind="coupon" status={state} size="sm" /> },
              { label: "Discount", value: discountLabel(coupon) },
              { label: "Minimum spend", value: coupon.minSubtotal > 0 ? <Money amount={coupon.minSubtotal} /> : "None" },
              { label: "Applies to", value: scopeLabel(coupon) },
              { label: "Valid", value: `${from}. ${to}.` },
              { label: "Uses", value: `${usesLabel(coupon)}${coupon.perCustomerLimit !== null ? `, ${coupon.perCustomerLimit} per customer` : ""}` },
            ]}
          />
        </Panel>

        <LinkTabs
          label="Coupon sections"
          tabs={[
            { href: hrefWith(`/admin/promotions/${coupon.id}`, {}), label: "Settings", active: tab === "settings" },
            { href: hrefWith(`/admin/promotions/${coupon.id}`, { tab: "usage" }), label: "Usage", active: tab === "usage", count: coupon.usedCount },
          ]}
        />

        {tab === "usage" ? <UsageTab couponId={coupon.id} canOpenOrders={can(user, "order:read")} /> : <SettingsTab coupon={coupon} />}
      </div>
    </div>
  );
}

async function SettingsTab({ coupon }: { coupon: CouponRecord }) {
  const [categories, products] = await Promise.all([listCategories(), listProductOptions()]);
  return <CouponForm coupon={coupon} categories={categories.map((category) => ({ id: category.id, name: category.name, isActive: category.isActive }))} products={products} />;
}

async function UsageTab({ couponId, canOpenOrders }: { couponId: string; canOpenOrders: boolean }) {
  const usage = await listCouponUsage(couponId, USAGE_LIMIT);
  return (
    <div className="grid min-w-0 gap-3">
      <CouponUsageTable rows={usage} canOpenOrders={canOpenOrders} />
      <p className="text-sm text-muted">
        {usage.length >= USAGE_LIMIT ? `Showing the latest ${USAGE_LIMIT} uses. ` : ""}A use is reserved when the order is placed, confirmed when it is paid, and given back if the order expires or is cancelled
        before payment.
      </p>
    </div>
  );
}
