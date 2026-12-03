import Link from "next/link";
import type { Product } from "@/modules/catalog/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { noticeText } from "@/components/product/availability";

/**
 * Ingredients, allergens, storage, and delivery and pickup for one product.
 * Sections without information are left out, except allergens: there the page says plainly
 * that none have been listed rather than implying the product is free of them.
 */

const linkClasses = "font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso";

function fulfilmentSentence(fulfilment: Product["fulfilment"]): string {
  if (fulfilment.delivery && fulfilment.pickup) return "Available for delivery or pickup.";
  if (fulfilment.delivery) return "Available for delivery only.";
  return "Available for pickup only.";
}

export function ProductDetails({ product }: { product: Product }) {
  const { availability, fulfilment } = product;
  const hasIngredients = product.ingredients.length > 0 || product.dietaryTags.length > 0;

  return (
    <section aria-labelledby="product-details-heading" className="min-w-0">
      <h2 id="product-details-heading" className="sr-only">
        Product details
      </h2>
      <Accordion type="multiple" className="border-t border-line">
        {hasIngredients ? (
          <AccordionItem value="ingredients">
            <AccordionTrigger>Ingredients</AccordionTrigger>
            <AccordionContent className="flex flex-col gap-3">
              {product.ingredients.length > 0 ? <p className="max-w-[62ch]">{product.ingredients.join(", ")}.</p> : null}
              {product.dietaryTags.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5" aria-label="Dietary information">
                  {product.dietaryTags.map((tag) => (
                    <li key={tag}>
                      <Badge tone="blush">{tag}</Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
            </AccordionContent>
          </AccordionItem>
        ) : null}

        <AccordionItem value="allergens">
          <AccordionTrigger>Allergens</AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3">
            {product.allergens.length > 0 ? (
              <p className="max-w-[62ch]">
                Contains <span className="font-semibold text-espresso">{product.allergens.join(", ")}</span>.
              </p>
            ) : (
              <p className="max-w-[62ch]">We have not listed allergens for this item yet.</p>
            )}
            <p className="max-w-[62ch] text-sm">
              If you have an allergy or a dietary need,{" "}
              <Link href="/contact" className={linkClasses}>
                contact us
              </Link>{" "}
              before ordering.
            </p>
          </AccordionContent>
        </AccordionItem>

        {product.storageNote ? (
          <AccordionItem value="storage">
            <AccordionTrigger>Storage</AccordionTrigger>
            <AccordionContent>
              <p className="max-w-[62ch] whitespace-pre-line">{product.storageNote}</p>
            </AccordionContent>
          </AccordionItem>
        ) : null}

        <AccordionItem value="fulfilment">
          <AccordionTrigger>Delivery and pickup</AccordionTrigger>
          <AccordionContent>
            <ul className="flex max-w-[62ch] list-disc flex-col gap-1.5 pl-5 marker:text-muted">
              <li>{fulfilmentSentence(fulfilment)}</li>
              {product.quoteOnly ? (
                <li>The date is agreed with you in your quotation.</li>
              ) : availability.sameDayEligible ? (
                <li>Can be ready the same day when ordered early. Otherwise {noticeText(availability.leadTimeHours).toLowerCase()}.</li>
              ) : (
                <li>{noticeText(availability.leadTimeHours)}.</li>
              )}
              {fulfilment.delivery && fulfilment.excludedZoneIds.length > 0 ? <li>Some delivery areas are not available for this item; checkout shows which.</li> : null}
              <li>You choose the date and a time window at checkout.</li>
            </ul>
            <p className="mt-3 text-sm">
              <Link href="/delivery" className={linkClasses}>
                Delivery areas, fees and pickup times
              </Link>
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  );
}
