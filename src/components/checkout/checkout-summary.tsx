import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CartView } from "@/modules/cart/types";
import { MediaImg } from "@/components/brand/media-image";
import { CartTotalsList } from "@/components/checkout/cart-totals";
import { THUMB } from "@/components/checkout/styles";

/** The order being placed: its lines and the server's totals for the chosen fulfilment. */
export function CheckoutSummary({ cart, method }: { cart: CartView; method: "DELIVERY" | "PICKUP" }) {
  const lines = cart.lines.filter((line) => !line.issue);
  return (
    <div className="min-w-0">
      <ul className="divide-y divide-hair-10">
        {lines.map((line) => {
          const details = [line.variantLabel, ...line.selections.map((selection) => `${selection.groupLabel}: ${selection.display}`)].filter(Boolean);
          return (
            <li key={line.id} className="flex gap-3 py-3 first:pt-0">
              <div className={cn(THUMB, "size-14")}>{line.image ? <MediaImg image={line.image} sizes="56px" fill alt="" /> : null}</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="min-w-0 font-display leading-snug font-medium break-anywhere text-fg">
                    {line.name} <span className="font-sans font-normal whitespace-nowrap text-fg-60">× {line.quantity}</span>
                  </p>
                  <p className="price-figures ml-auto whitespace-nowrap text-fg">{formatMoney(line.lineTotal)}</p>
                </div>
                {details.length ? <p className="mt-0.5 line-clamp-2 text-sm leading-snug break-anywhere text-fg-60">{details.join(" · ")}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
      <CartTotalsList
        className="mt-4 border-t border-hair-10 pt-4"
        totals={cart.totals}
        coupon={cart.coupon}
        delivery={method === "DELIVERY" ? { label: "Delivery", pending: "Choose an area", free: "Free" } : { label: "Pickup", pending: "Free", free: "Free" }}
      />
    </div>
  );
}
