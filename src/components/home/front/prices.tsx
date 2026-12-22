import { Check } from "lucide-react";
import Link from "next/link";
import type { PriceCategory, PricesProps } from "@/components/home/front/types";
import { BlurText, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Columns from 810px (where the template leaves its phone layout), and how wide the row may grow, for one, two or three cards (a card is 421px in the template). */
const COLUMNS: Record<number, string> = {
  1: "min-[50.625rem]:mx-auto min-[50.625rem]:max-w-[26.3125rem]",
  2: "min-[50.625rem]:mx-auto min-[50.625rem]:max-w-[54.125rem] min-[50.625rem]:grid-cols-2",
  3: "min-[50.625rem]:grid-cols-3",
};

/**
 * The five shared rows of the cards from 810px. The product list takes any spare height, so the
 * buttons stay on the bottom edge. At the template's width a card is never shorter than the
 * template's 675px, even when every description fits one line.
 */
const ROWS = "min-[50.625rem]:grid-rows-[auto_auto_auto_1fr_auto] min-[90rem]:min-h-[42.1875rem]";

/**
 * Slot 10 of the home page, the template's "Pricing" section: a centred header over three plan
 * cards, the middle one lit. One card per category: its name, its description, its lowest price
 * as the big figure, six of its products with their prices, and a button to the full list.
 *
 * From 810px the cards share their rows (a subgrid), so names, figures, lists and buttons line
 * up across the three whatever the length of a description.
 */
export function Prices({ text, categories }: PricesProps) {
  if (categories.length === 0) return null;
  return (
    <section id="prices" aria-labelledby="prices-heading" className="container-site section-space">
      <SectionHeader id="prices-heading" tag={text.tag} title={text.title} lead={text.lead} leadClassName="max-w-[31.25rem]" />
      <RevealGroup as="ul" delay={0.3} stagger={0.1} className={cn("mt-16 grid gap-8 min-[50.625rem]:mt-20 min-[50.625rem]:gap-x-4 min-[50.625rem]:gap-y-0 min-[67.5rem]:gap-x-6", ROWS, COLUMNS[Math.min(categories.length, 3)])}>
        {categories.map((category, index) => (
          <RevealItem
            as="li"
            key={category.id}
            className={cn(
              // 32px of padding as the template; less while three cards share a tablet's or a small laptop's width.
              "flex min-w-0 flex-col card-noir p-4 2xs:p-6 min-[22.5rem]:p-8 min-[50.625rem]:row-span-5 min-[50.625rem]:grid min-[50.625rem]:grid-rows-subgrid min-[50.625rem]:p-5 min-[67.5rem]:p-6 xl:p-8",
              category.featured ? "border-gold-shade glow-strong" : "border-hair-warm bg-noir-sunken glow-foot",
            )}
          >
            <PlanCard category={category} delay={0.2 + index * 0.1} />
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

/** The five rows of a card: name, description, figure, products, button. `delay` starts the text effect in step with the card's rise. */
function PlanCard({ category, delay }: { category: PriceCategory; delay: number }) {
  return (
    <>
      {/* 24px on a phone and 32px on a wide screen, as the template's plan name; a little smaller where the screen is narrower than the template goes. */}
      <h3 className="font-display text-[1.375rem] leading-none font-medium tracking-[-0.02em] break-anywhere text-fg min-[22.5rem]:text-2xl min-[50.625rem]:text-[1.875rem] min-[90rem]:text-[2rem]">
        {/* As in the template, a card title sharpens letter by letter and its text word by word. */}
        <BlurText text={category.name} unit="char" delay={delay} />
      </h3>
      {category.description ? <BlurText as="p" text={category.description} delay={delay + 0.1} className="mt-4 text-fg-80" /> : <p className="mt-4" />}
      {/* The category's lowest price, then a small "and up" where the template sets its "/ month". */}
      <p className="mt-15 flex flex-wrap items-baseline gap-x-2">
        <span className="text-section text-foil">{formatMoney(category.lowestPrice)}</span> <span className="font-display text-2xl leading-none font-normal text-fg">and up</span>
      </p>
      {/* 40px from the figure to the first line of text: each row is a 44px target, so its text starts 11px in. */}
      <ul className="@container mt-[1.8125rem]">
        {category.products.map((product, index) => (
          <li key={product.id}>
            <Link href={product.href} className={cn("group flex min-h-11 items-center py-1 transition-colors duration-200 hover:text-gold-light", index < 2 ? "text-fg" : "text-fg-80")}>
              <span aria-hidden="true" className="mr-2.5 grid size-4 shrink-0 place-items-center rounded-full bg-linear-to-b from-gold-hi via-gold to-gold-shade text-gold-ink">
                <Check className="size-2.5" strokeWidth={3.5} />
              </span>
              {/* In a narrow card (a small phone, or three across on a tablet) the price goes under the name, so the name keeps whole words and is not squeezed into three lines. */}
              <span className="flex min-w-0 flex-1 flex-col @[16rem]:flex-row @[16rem]:items-center">
                <span className="min-w-0 flex-1 break-anywhere">{product.name}</span>{" "}
                <span className="shrink-0 whitespace-nowrap @[16rem]:ml-1">
                  {/* The template's small text: 14px, set tight. With that and slightly closer gaps, the longest name still fits one line beside it. */}
                  {product.minPrice !== product.maxPrice ? <span className="text-sm tracking-[-0.04em] text-fg-60 transition-colors duration-200 group-hover:text-gold-light">From </span> : null}
                  <span className="price-figures">{formatMoney(product.minPrice)}</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-[3.125rem] min-[50.625rem]:self-end">
        {/* Less side padding while three cards share a tablet's width, so the label stays on one line. */}
        <PillLink href={category.cta.href} variant={category.featured ? "gold" : "ghost"} full="always" className="min-[50.625rem]:max-[67.4375rem]:px-4">
          {category.cta.label}
        </PillLink>
      </div>
    </>
  );
}
