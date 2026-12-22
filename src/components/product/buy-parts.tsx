"use client";

import { CircleAlert, CircleCheck, Clock3, Heart, TriangleAlert, type LucideIcon } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useBuy } from "@/components/product/buy-context";
import type { AvailabilityTone } from "@/components/product/availability";

/** Small pieces of the product page that read the visitor's state from `ProductBuyProvider`. */

/** The page's one large figure: 28px on a phone, 32px beside the gallery, 40px at full width. Gradient gold, as prices are on the cards. */
const FIGURE = "text-foil text-[1.75rem] leading-[1.1] whitespace-nowrap min-[50.625rem]:text-[2rem] min-[90rem]:text-[2.5rem]";

/** The price of the configuration as it stands. A preview: the server prices the line when it is added. */
export function BuyPrice() {
  const { product, priced, variant } = useBuy();

  if (product.quoteOnly) {
    return (
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
          <span className="text-fg-60">From</span>
          {/* price-figures stays outside cn(): tailwind-merge would drop it beside a text colour. */}
          <span className={`price-figures ${FIGURE}`}>{formatMoney(product.minPrice)}</span>
        </p>
        <p className="text-sm text-fg-60">A guide price. The final price is in your quotation.</p>
      </div>
    );
  }

  const unitPrice = priced?.unitPrice ?? variant?.price ?? product.minPrice;
  const options = priced?.unitOptionsTotal ?? 0;
  return (
    <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1" aria-live="polite">
      <span className={`price-figures ${FIGURE}`}>{formatMoney(unitPrice)}</span>
      {options > 0 ? <span className="text-sm text-fg-60">includes {formatMoney(options)} of options</span> : null}
    </p>
  );
}

/** Every state has its own icon as well as its colour, so none of them is told apart by colour alone. */
const TONE: Record<AvailabilityTone, { icon: LucideIcon; iconClass: string; textClass: string }> = {
  success: { icon: CircleCheck, iconClass: "text-success", textClass: "text-fg-80" },
  warning: { icon: TriangleAlert, iconClass: "text-warning", textClass: "text-warning" },
  danger: { icon: CircleAlert, iconClass: "text-danger", textClass: "text-danger" },
  neutral: { icon: Clock3, iconClass: "text-gold-bright", textClass: "text-fg-80" },
};

/** "Needs 2 days' notice", "Only 3 left", "Sold out" and so on for the chosen size, refreshed with live stock. */
export function BuyAvailability({ className }: { className?: string }) {
  const { status } = useBuy();
  const tone = TONE[status.tone];
  const Icon = tone.icon;
  return (
    <p className={cn("flex min-w-0 items-start gap-2.5 font-medium", tone.textClass, className)} aria-live="polite">
      <Icon aria-hidden className={cn("mt-[0.1875rem] size-4 shrink-0", tone.iconClass)} strokeWidth={1.75} />
      <span className="min-w-0 break-anywhere">{status.label}</span>
    </p>
  );
}

/** The wishlist heart: a quiet 44px circle. Signed-out visitors are sent to sign in and brought back to this product. */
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
        "grid size-11 shrink-0 place-items-center rounded-full border bg-fg/5 transition-colors duration-200 focus-visible:outline-gold-bright",
        wished ? "border-hair-gold-strong text-gold-bright" : "border-hair-16 text-fg-80 hover:border-gold-shade hover:text-fg",
        wishPending && "opacity-60",
        className,
      )}
    >
      {/* Saved is a filled heart, not only a gold one. */}
      <Heart aria-hidden className={cn("size-5", wished && "fill-current")} strokeWidth={1.75} />
    </button>
  );
}
