import Link from "next/link";
import { BadgePercent } from "lucide-react";
import { EmptyState } from "@/components/data/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** A coupon id that does not exist, or was deleted. */
export default function CouponNotFound() {
  return (
    <div className="grid min-w-0 gap-6">
      <h1 className="text-h2">Coupon not found</h1>
      <EmptyState
        icon={<BadgePercent />}
        title="There is no coupon at this address"
        description="It may have been deleted, or the link was mistyped. The coupon list shows every code."
        action={
          <Link href="/admin/promotions" className={buttonVariants()}>
            All promotions
          </Link>
        }
      />
    </div>
  );
}
