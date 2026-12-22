import type { CSSProperties } from "react";
import Link from "next/link";
import { BrandSymbol, CategoryGlyph } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";
import { MoreEnter } from "@/components/home/front/more-enter";
import type { MoreFromMenuProps, MoreProduct } from "@/components/home/front/types";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { Ticker } from "@/components/noir/ticker";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** On phones the template shows a column of four cards in place of the drifting row. */
const PHONE_CARDS = 4;

/**
 * The width that sets the heading on two balanced lines, as every heading in the template stands.
 * It is in em of the heading's own size, so the break is the same at every screen width: 0.29em a
 * character is about seven tenths of the text's natural width. Never under 5.5em, and never over
 * 12.3em, the template's box for a centred heading (888px at 72px).
 */
function headingMeasure(title: string): string {
  return `${Math.min(Math.max(title.trim().length * 0.29, 5.5), 12.3).toFixed(2)}em`;
}

/**
 * Slot 6 of the home page: more products (the template's "Client Results").
 * Centred header over a star field with the button under the lead, then, from 810px, a row of
 * tall cards that runs off both edges of the screen and drifts. Below 810px the template has no
 * row: the first four cards are stacked in a column, and so are ours (two by two from 560px, so
 * a card keeps its phone proportions on a small tablet). Only one of the two is ever displayed,
 * so nothing is announced or focused twice.
 * Renders nothing when there is no product to show.
 */
export function MoreFromMenu({ text, cta, products }: MoreFromMenuProps) {
  if (products.length === 0) return null;
  return (
    <section
      id="more"
      aria-labelledby="more-heading"
      style={{ "--h2-measure": headingMeasure(text.title) } as CSSProperties}
      className="relative overflow-x-clip pt-30 min-[22.5rem]:pt-40 min-[50.625rem]:pt-60"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-15 h-[30rem] min-[50.625rem]:top-30 min-[50.625rem]:h-[34rem]">
        <StarField count={44} seed={63} twinkle />
      </div>
      <div className="container-site relative">
        <SectionHeader
          id="more-heading"
          tag={text.tag}
          title={text.title}
          lead={text.lead}
          // The button is 60px under the lead from 810px and 40px below, as in the template (the shared header steps at 768px).
          className="[&>h2]:max-w-(--h2-measure) [&>h2]:text-balance max-[50.5625rem]:[&>div:last-child]:gap-10"
          leadClassName="max-w-[30.25rem] text-balance"
          action={<PillLink href={cta.href}>{cta.label}</PillLink>}
        />
      </div>

      <RevealGroup as="ul" delay={0.3} stagger={0.1} className="container-site relative mt-20 grid grid-cols-1 gap-5 min-[35rem]:grid-cols-2 min-[50.625rem]:hidden">
        {products.slice(0, PHONE_CARDS).map((product) => (
          <RevealItem as="li" key={product.id} className="flex min-w-0">
            <MoreCard product={product} sizes="(min-width: 560px) 46vw, 92vw" />
          </RevealItem>
        ))}
      </RevealGroup>

      <MoreEnter className="relative mt-20 hidden min-[50.625rem]:block">
        <Ticker label={text.title} speed={30} gap={10}>
          {products.map((product) => (
            <MoreCard key={product.id} product={product} sizes="346px" className="w-[21.625rem]" />
          ))}
        </Ticker>
      </MoreEnter>
    </section>
  );
}

/**
 * The tall card of the row: a photograph with the category's mark at the top left and the price
 * at the top right, then the name, a two-line description and the category. The whole card is one
 * link to the product. The text comes first in the markup, so the link is read name first; the
 * photograph is moved above it for the eye.
 */
function MoreCard({ product, sizes, className }: { product: MoreProduct; sizes: string; className?: string }) {
  const ranged = product.minPrice !== product.maxPrice;
  return (
    <Link
      href={product.href}
      draggable={false}
      className={cn(
        "flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-hair-16 bg-noir-raised transition-colors duration-200 hover:border-hair-gold focus-visible:border-hair-gold",
        className,
      )}
    >
      <div className="order-2 flex grow flex-col bg-linear-to-b from-noir-tile to-noir-raised p-4 min-[22.5rem]:p-6">
        <h3 className="font-sans text-[1.25rem] leading-[1.4] font-medium tracking-[-0.04em] break-anywhere text-fg">{product.name}</h3>
        {/* No `block` here: the clamp needs its own display value. */}
        {product.shortDescription ? <span className="mt-3 line-clamp-2 text-fg-80">{product.shortDescription}</span> : null}
        <span className="mt-auto flex items-center gap-2 pt-3">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-hair-16 bg-noir-tile text-fg">
            <BrandSymbol size={18} />
          </span>
          <span className="min-w-0 break-anywhere text-fg">{product.categoryName}</span>
        </span>
      </div>

      <span className="relative order-1 block aspect-[350/445] w-full shrink-0 bg-noir-sunken min-[50.625rem]:aspect-auto min-[50.625rem]:h-[27.75rem]">
        {product.image ? <MediaImg image={product.image} fill sizes={sizes} alt="" /> : null}
        <span
          aria-hidden="true"
          className="absolute top-4 left-4 grid size-9 place-items-center rounded-full border border-hair-16 bg-noir/70 text-gold-light min-[22.5rem]:top-6 min-[22.5rem]:left-6"
        >
          <CategoryGlyph glyph={product.categoryGlyph} />
        </span>
        <span className="absolute top-[1.1875rem] right-4 inline-flex min-h-[1.875rem] items-center gap-1 rounded-full bg-noir/65 px-3 text-fg-80 min-[22.5rem]:top-[1.6875rem] min-[22.5rem]:right-6">
          {ranged ? "From " : null}
          <span className="price-figures text-fg">{formatMoney(product.minPrice)}</span>
        </span>
      </span>
    </Link>
  );
}
