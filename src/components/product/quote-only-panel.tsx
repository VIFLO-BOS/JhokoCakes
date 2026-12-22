import { PillLink } from "@/components/noir/pill-button";

/** The three steps of a custom request, in the home page's words. */
const STEPS = [
  { title: "Send your idea", body: "Tell us the occasion, the date, the size and any photos you have." },
  { title: "Get a quotation", body: "We reply with a price and what it covers. Ask for changes if you need them." },
  { title: "Accept and pay", body: "Accept the quotation online and pay the deposit to book your date." },
];

/** Shown in place of the configurator for products sold only through a quotation. Its button is the page's one gold button. */
export function QuoteOnlyPanel({ slug, name }: { slug: string; name: string }) {
  return (
    <section aria-labelledby="quote-only-heading" className="card-noir glow-foot flex min-w-0 flex-col gap-6 p-5 min-[22.5rem]:p-6 min-[67.5rem]:p-8">
      <div className="flex flex-col gap-3">
        <h2 id="quote-only-heading" className="text-item-title text-fg">
          How to order
        </h2>
        <p className="text-fg-80">
          <span className="break-anywhere">{name}</span> is made to your own design, so it cannot be added to the cart. Send us what you have in mind and we reply with a quotation. You decide whether to go ahead.
        </p>
      </div>
      <ol className="flex flex-col border-t border-hair-10">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3 border-b border-hair-10 py-4">
            {/* The list is numbered for screen readers by the <ol> itself. */}
            <span aria-hidden className="price-figures grid size-6 shrink-0 place-items-center rounded-full border border-hair-gold-strong text-sm leading-none text-gold-bright">
              {index + 1}
            </span>
            <p className="min-w-0 text-fg-60">
              <span className="font-medium text-fg">{step.title}</span>
              <span className="sr-only">: </span>
              <span className="mt-0.5 block">{step.body}</span>
            </p>
          </li>
        ))}
      </ol>
      <PillLink href={`/custom-order?product=${encodeURIComponent(slug)}`} className="xs:self-start">
        Request a quotation
      </PillLink>
    </section>
  );
}
