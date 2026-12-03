import { formatMoney } from "@/lib/money";
import type { CartView } from "@/modules/cart/types";
import { MediaImg } from "@/components/brand/media-image";
import { CartTotalsList } from "@/components/checkout/cart-totals";

/** The order being placed: its lines and the server's totals for the chosen fulfilment. */
export function CheckoutSummary({ cart, method }: { cart: CartView; method: "DELIVERY" | "PICKUP" }) {
  const lines = cart.lines.filter((line) => !line.issue);
  return (
    <div className="min-w-0">
      <ul className="divide-y divide-line">
        {lines.map((line) => {
          const details = [line.variantLabel, ...line.selections.map((selection) => `${selection.groupLabel}: ${selection.display}`)].filter(Boolean);
          return (
            <li key={line.id} className="flex gap-3 py-3 first:pt-0">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-control bg-blush">
                {line.image ? <MediaImg image={line.image} sizes="56px" fill alt="" /> : null}
                <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-deep px-1 text-[0.6875rem] font-semibold leading-5 text-ivory">
                  {line.quantity}
                  <span className="sr-only"> ×</span>
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="min-w-0 text-[0.9375rem] font-semibold leading-snug break-anywhere text-espresso">{line.name}</p>
                  <p className="price-figures ml-auto whitespace-nowrap text-[0.9375rem] text-espresso">{formatMoney(line.lineTotal)}</p>
                </div>
                {details.length ? <p className="mt-0.5 line-clamp-2 text-sm leading-snug break-anywhere text-muted">{details.join(" · ")}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
      <CartTotalsList
        className="mt-4 border-t border-line pt-4"
        totals={cart.totals}
        coupon={cart.coupon}
        delivery={method === "DELIVERY" ? { label: "Delivery", pending: "Choose an area", free: "Free" } : { label: "Pickup", pending: "Free", free: "Free" }}
      />
    </div>
  );
}
