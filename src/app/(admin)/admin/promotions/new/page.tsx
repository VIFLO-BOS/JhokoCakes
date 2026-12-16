import type { Metadata } from "next";
import { requireStaff } from "@/server/auth/session";
import { listCategories, listProductOptions } from "@/modules/catalog";
import { PageHeader } from "@/components/data/page-header";
import { CouponForm } from "@/components/admin/promotions/coupon-form";

export const metadata: Metadata = { title: "New coupon" };

export default async function NewCouponPage() {
  await requireStaff("promotion:manage", "/admin/promotions/new");
  const [categories, products] = await Promise.all([listCategories(), listProductOptions()]);

  return (
    <div className="min-w-0">
      <PageHeader
        title="New coupon"
        backHref="/admin/promotions"
        backLabel="All promotions"
        description="A promo code customers type in their cart. It works as soon as it is created if it is on and its start date has passed."
      />
      <CouponForm coupon={null} categories={categories.map((category) => ({ id: category.id, name: category.name, isActive: category.isActive }))} products={products} />
    </div>
  );
}
