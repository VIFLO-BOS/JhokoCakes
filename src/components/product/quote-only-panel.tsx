import { Check } from "lucide-react";
import { ArrowLink } from "@/components/brand/arrow-button";

/** Shown in place of the configurator for products sold only through a quotation. */
export function QuoteOnlyPanel({ slug, name }: { slug: string; name: string }) {
  return (
    <section aria-labelledby="quote-only-heading" className="flex min-w-0 flex-col gap-5 rounded-card bg-blush p-5 sm:p-8">
      <div className="flex flex-col gap-2">
        <h2 id="quote-only-heading" className="text-h3 text-espresso">
          Made to your brief
        </h2>
        <p className="text-cocoa">
          <span className="break-anywhere">{name}</span> is designed around your event, so it is not added to the cart. Tell us what you have in mind and we will send you a quotation to accept and pay online.
        </p>
      </div>
      <ul className="flex flex-col gap-2 text-sm text-espresso">
        {["Share your date, guest numbers and design ideas", "Receive an itemised quotation", "Accept it and pay securely to book your date"].map((step) => (
          <li key={step} className="flex items-start gap-2.5">
            <span aria-hidden className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-deep text-ivory">
              <Check className="size-3" strokeWidth={3} />
            </span>
            <span className="min-w-0">{step}</span>
          </li>
        ))}
      </ul>
      <div>
        <ArrowLink href={`/custom-order?product=${encodeURIComponent(slug)}`} size="lg" className="w-full xs:w-auto">
          Request a quotation
        </ArrowLink>
      </div>
    </section>
  );
}
