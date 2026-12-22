import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import type { Product } from "@/modules/catalog/types";
import { GoldDot } from "@/components/noir/surface";
import { noticeText } from "@/components/product/availability";

/**
 * Ingredients, allergens, storage, and delivery and pickup for one product, as rows divided by
 * hairlines: everything is in view, nothing waits behind a click.
 * Rows without information are left out, except allergens: there the page says plainly
 * that none have been listed rather than implying the product is free of them.
 */

const inlineLink = "font-medium text-fg underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright";

function fulfilmentSentence(fulfilment: Product["fulfilment"]): string {
  if (fulfilment.delivery && fulfilment.pickup) return "Available for delivery or pickup.";
  if (fulfilment.delivery) return "Available for delivery only.";
  return "Available for pickup only.";
}

/** One row: the name at the left and the detail beside it once the column is 448px wide, stacked in a narrower one. */
function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-x-6 gap-y-2 border-b border-hair-10 py-5 @md:grid-cols-[9.5rem_minmax(0,1fr)]">
      <dt className="font-medium text-fg">{term}</dt>
      <dd className="flex min-w-0 flex-col gap-3 text-fg-80">{children}</dd>
    </div>
  );
}

export function ProductDetails({ product }: { product: Product }) {
  const { availability, fulfilment } = product;
  const hasIngredients = product.ingredients.length > 0 || product.dietaryTags.length > 0;

  const fulfilmentLines: string[] = [fulfilmentSentence(fulfilment)];
  if (product.quoteOnly) fulfilmentLines.push("The date is agreed with you in your quotation.");
  else if (availability.sameDayEligible) fulfilmentLines.push(`Can be ready the same day when ordered early. Otherwise ${noticeText(availability.leadTimeHours).toLowerCase()}.`);
  else fulfilmentLines.push(`${noticeText(availability.leadTimeHours)}.`);
  if (fulfilment.delivery && fulfilment.excludedZoneIds.length > 0) fulfilmentLines.push("Some delivery areas are not available for this item. Checkout shows which.");
  fulfilmentLines.push("You choose the date and a time window at checkout.");

  return (
    <section aria-labelledby="product-details-heading" className="@container min-w-0">
      <h2 id="product-details-heading" className="text-item-title text-fg">
        Details
      </h2>
      <dl className="mt-4 border-t border-hair-10">
        {hasIngredients ? (
          <Row term="Ingredients">
            {product.ingredients.length > 0 ? <p className="max-w-[68ch]">{product.ingredients.join(", ")}.</p> : null}
            {product.dietaryTags.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5" aria-label="Dietary information">
                {product.dietaryTags.map((tag) => (
                  <li key={tag} className="rounded-full border border-hair-12 bg-noir-tile px-3 py-1 text-sm leading-[1.4] text-fg-80">
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}
          </Row>
        ) : null}

        <Row term="Allergens">
          {product.allergens.length > 0 ? (
            <p className="max-w-[68ch]">
              Contains <span className="font-medium text-fg">{product.allergens.join(", ")}</span>.
            </p>
          ) : (
            <p className="max-w-[68ch]">We have not listed allergens for this item yet.</p>
          )}
          <p className="max-w-[68ch] text-fg-60">
            If you have an allergy or a dietary need,{" "}
            <Link href="/contact" className={inlineLink}>
              contact us
            </Link>{" "}
            before ordering.
          </p>
        </Row>

        {product.storageNote ? (
          <Row term="Storage">
            <p className="max-w-[68ch] whitespace-pre-line">{product.storageNote}</p>
          </Row>
        ) : null}

        <Row term="Delivery and pickup">
          <ul className="flex max-w-[68ch] flex-col gap-2">
            {fulfilmentLines.map((line) => (
              <li key={line} className="flex min-w-0 items-start gap-3">
                {/* Centred on the first line of text: 16px type on a 22.4px line. */}
                <GoldDot size={4} className="mt-[0.5625rem]" />
                <span className="min-w-0">{line}</span>
              </li>
            ))}
          </ul>
          <Link href="/delivery" className="group inline-flex min-h-11 w-fit max-w-full items-center gap-1.5 rounded-[4px] font-medium text-fg-80 transition-colors duration-200 hover:text-gold-bright">
            <span className="min-w-0">Delivery areas, fees and pickup times</span>
            <ArrowUpRight aria-hidden focusable="false" strokeWidth={1.5} className="size-4 shrink-0 text-gold-bright" />
          </Link>
        </Row>
      </dl>
    </section>
  );
}
