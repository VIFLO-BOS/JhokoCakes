import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CartTotals, CouponView } from "@/modules/cart/types";

/**
 * The figures of a priced cart, exactly as the server computed them. Used by the cart page and
 * the checkout summary. `delivery` says what to show on the delivery line when there is no fee yet.
 */

function Row({ label, value, strong, tone, hint }: { label: string; value: string; strong?: boolean; tone?: "success" | "muted"; hint?: string }) {
  return (
    <div className={cn("flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5", strong ? "text-base" : "text-[0.9375rem]")}>
      <dt className={cn("min-w-0", strong ? "font-semibold text-espresso" : "text-cocoa")}>
        {label}
        {hint ? <span className="block text-xs font-normal text-muted">{hint}</span> : null}
      </dt>
      <dd className={cn("price-figures ml-auto whitespace-nowrap", strong ? "text-xl text-espresso" : "font-medium text-espresso", tone === "success" && "text-success", tone === "muted" && "font-normal text-muted")}>{value}</dd>
    </div>
  );
}

export function CartTotalsList({
  totals,
  coupon,
  delivery,
  totalLabel = "Total",
  className,
}: {
  totals: CartTotals;
  coupon: CouponView | null;
  /** Wording for the delivery line while there is no fee: "Calculated at checkout", "Choose an area". */
  delivery: { label: string; pending: string; free?: string };
  totalLabel?: string;
  className?: string;
}) {
  const deliveryValue = totals.deliveryFee === null ? delivery.pending : totals.deliveryFee === 0 ? (delivery.free ?? "Free") : formatMoney(totals.deliveryFee);
  return (
    <dl className={cn("space-y-2.5", className)}>
      <Row label="Subtotal" value={formatMoney(totals.subtotal)} />
      {totals.discountTotal > 0 ? <Row label={`Discount${coupon && !coupon.problem ? ` (${coupon.code})` : ""}`} value={`−${formatMoney(totals.discountTotal)}`} tone="success" /> : null}
      <Row label={delivery.label} value={deliveryValue} tone={totals.deliveryFee === null ? "muted" : undefined} />
      {totals.taxTotal > 0 ? <Row label={totals.taxLabel ?? "Tax"} value={formatMoney(totals.taxTotal)} /> : null}
      <div className="border-t border-line pt-3">
        <Row label={totalLabel} value={formatMoney(totals.total)} strong />
      </div>
      {totals.taxIncluded > 0 ? (
        <p className="text-xs text-muted">
          Includes {formatMoney(totals.taxIncluded)} {totals.taxLabel ?? "tax"}
        </p>
      ) : null}
    </dl>
  );
}
