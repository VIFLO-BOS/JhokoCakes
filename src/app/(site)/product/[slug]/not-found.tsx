import Link from "next/link";
import { ArrowLink } from "@/components/brand/arrow-button";
import { Button } from "@/components/ui/button";

/** A product address that does not exist, or a product no longer on sale. */
export default function ProductNotFound() {
  return (
    <section aria-labelledby="product-missing" className="container-narrow section-y flex flex-col items-center text-center">
      <p className="text-eyebrow text-champagne-ink">Not on the menu</p>
      <h1 id="product-missing" className="text-h1 mt-4 text-espresso">
        We could not find that product
      </h1>
      <p className="text-body-lg mt-5 max-w-[48ch] text-cocoa">It may have been renamed or taken off the menu. Everything we bake right now is in the shop.</p>
      <div className="mt-8 flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:items-center">
        <ArrowLink href="/shop" size="lg">
          Browse the shop
        </ArrowLink>
        <Button asChild variant="secondary" size="lg">
          <Link href="/custom-order">Request a custom order</Link>
        </Button>
      </div>
    </section>
  );
}
