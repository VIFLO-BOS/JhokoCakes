"use client";

import { Heart } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { Money } from "@/components/data/money";
import { useBuy } from "@/components/product/buy-context";
import type { AvailabilityTone } from "@/components/product/availability";

/** Small pieces of the product page that read the visitor's state from `ProductBuyProvider`. */

/** The price of the configuration as it stands. A preview: the server prices the line when it is added. */
export function BuyPrice() {
  const { product, priced, variant } = useBuy();

  if (product.quoteOnly) {
    return (
      <div className="flex flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-espresso">
          <span className="text-sm font-medium text-cocoa">From</span>
          <Money amount={product.minPrice} className="text-2xl sm:text-3xl" />
        </p>
        <p className="text-sm text-muted">A guide price. The final price is confirmed in your quotation.</p>
      </div>
    );
  }

  const unitPrice = priced?.unitPrice ?? variant?.price ?? product.minPrice;
  const options = priced?.unitOptionsTotal ?? 0;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-espresso" aria-live="polite">
      <Money amount={unitPrice} className="text-2xl sm:text-3xl" />
      {options > 0 ? <span className="text-sm text-muted">includes {formatMoney(options)} of options</span> : null}
    </p>
  );
}

const TONE_DOT: Record<AvailabilityTone, string> = { success: "bg-success", warning: "bg-warning", danger: "bg-danger", neutral: "bg-champagne-ink" };
const TONE_TEXT: Record<AvailabilityTone, string> = { success: "text-success", warning: "text-warning", danger: "text-danger", neutral: "text-cocoa" };

/** "Needs 2 days' notice", "Only 3 left", "Sold out"… for the chosen size, refreshed with live stock. */
export function BuyAvailability({ className }: { className?: string }) {
  const { status } = useBuy();
  return (
    <p className={cn("flex min-w-0 items-center gap-2 text-sm font-medium", TONE_TEXT[status.tone], className)} aria-live="polite">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", TONE_DOT[status.tone])} />
      <span className="min-w-0">{status.label}</span>
    </p>
  );
}

/** The wishlist heart. Signed-out visitors are sent to sign in and brought back to this product. */
export function WishlistButton({ className }: { className?: string }) {
  const { wished, wishPending, toggleWish, product } = useBuy();
  return (
    <button
      type="button"
      onClick={toggleWish}
      aria-pressed={wished}
      aria-busy={wishPending || undefined}
      aria-label={wished ? `Remove ${product.name} from your wishlist` : `Save ${product.name} to your wishlist`}
      title={wished ? "Saved to your wishlist" : "Save to your wishlist"}
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-full border border-line-strong bg-white text-espresso transition-colors duration-150 ease-brand hover:border-espresso",
        wishPending && "opacity-60",
        className,
      )}
    >
      <Heart aria-hidden className={cn("size-5 transition-colors duration-150 ease-brand", wished && "fill-espresso")} strokeWidth={1.75} />
    </button>
  );
}
