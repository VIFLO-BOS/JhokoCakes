import Link from "next/link";
import { CategoryGlyph } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";
import type { HomeCategory, MenuCardsProps } from "@/components/home/front/types";
import { BlurText, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { SectionHeader } from "@/components/noir/section-header";
import { formatMoney } from "@/lib/money";

/**
 * Slot 4 of the home page: one tall card per category (the template's "What We Do").
 * Centred header over a star field, then three cards in the narrower container. Each card has its
 * title at the top, a photograph tile floating in the middle and the text at the foot, and is one
 * link to the category. Renders nothing when there is no category to show.
 *
 * Spacing is the template's: 240px above the tag from 810px (160px on phones), only 12px from the
 * tag to the heading (this section alone), 80px from the lead to the cards, 10px between cards.
 * The heading's box is the template's 888px at 72px, kept in em so the heading breaks the same
 * way at every width.
 */
export function MenuCards({ text, categories }: MenuCardsProps) {
  if (categories.length === 0) return null;
  return (
    <section id="menu" aria-labelledby="menu-heading" className="relative overflow-x-clip pt-30 min-[22.5rem]:pt-40 min-[50.625rem]:pt-60">
      {/* The stars sit behind the header only, across the whole screen. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-15 h-[26rem] min-[50.625rem]:top-30 min-[50.625rem]:h-[28rem]">
        <StarField count={44} seed={41} twinkle />
      </div>
      <div className="container-site relative">
        <SectionHeader
          id="menu-heading"
          tag={text.tag}
          title={text.title}
          lead={text.lead}
          className="[&>h2]:max-w-[12.33em] [&>.tag-pill]:mb-3"
          leadClassName="max-w-[18rem] text-balance min-[50.625rem]:max-w-[44.375rem]"
        />
      </div>
      <RevealGroup as="ul" delay={0.3} stagger={0.1} className="container-site-narrow relative mt-20 grid grid-cols-1 gap-3 min-[50.625rem]:grid-cols-3 min-[50.625rem]:gap-2.5">
        {categories.map((category) => (
          <RevealItem as="li" key={category.id} className="flex min-w-0">
            <MenuCard category={category} />
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

/**
 * The tall card. The whole card is the link, so its name is read as the title, the description and the price.
 * The tile hangs a fixed distance under the title and the text is pushed to the foot, so the three
 * tiles stand level whatever the length of each description.
 */
function MenuCard({ category }: { category: HomeCategory }) {
  // The last word runs from white into gold, as the template's card titles do; a one-word name is that word.
  const words = category.name.trim().split(/\s+/);
  const lastWord = words.pop() ?? "";
  const firstWords = words.join(" ");
  return (
    <Link
      href={category.href}
      className="card-noir glow-strong group/menu flex min-h-[33.4375rem] w-full min-w-0 flex-col items-center rounded-2xl border-hair-16 p-5 text-center transition-colors duration-200 [--glow-o:0.85] hover:border-hair-gold hover:[--glow-o:1] focus-visible:border-hair-gold focus-visible:[--glow-o:1] min-[22.5rem]:p-8"
    >
      <h3 className="text-card-title-lg max-w-full">
        {firstWords ? (
          <>
            <BlurText text={firstWords} className="text-fg" />{" "}
          </>
        ) : null}
        {/* One piece, so the word carries its own gradient. */}
        <BlurText text={lastWord} unit="block" delay={words.length * 0.05} className="text-gilt" />
      </h3>

      {/* With a two-line description, as in the template, this puts the tile midway between the title and the text: 82px under a 24px title, 73px under the 40px one. */}
      <span aria-hidden="true" className="relative mt-[5.125rem] block w-[min(12.5rem,100%)] shrink-0 min-[90rem]:mt-[4.5625rem]">
        {/* The light the tile throws on the card under it. */}
        <span className="absolute -inset-x-[18%] -bottom-[22%] h-[55%] bg-[radial-gradient(50%_50%_at_50%_50%,rgb(var(--glow)/0.42),transparent_100%)]" />
        <span className="relative block aspect-square overflow-hidden rounded-[2.5rem] border border-hair-gold-strong bg-noir-sunken transition-transform duration-500 ease-(--ease-soft) motion-safe:group-hover/menu:-translate-y-1.5">
          {category.image ? (
            <MediaImg image={category.image} fill sizes="200px" alt="" />
          ) : (
            <span className="grid size-full place-items-center text-gold-light">
              <CategoryGlyph glyph={category.glyph} className="size-18" />
            </span>
          )}
          {/* Rim light along the top edge, as on the template's glass objects. */}
          <span className="absolute inset-0 rounded-[inherit] shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-28px_36px_-22px_rgb(10_7_3/0.7)]" />
        </span>
      </span>

      <span className="mt-auto block w-full max-w-[18.375rem] pt-8">
        {category.description ? <BlurText text={category.description} delay={0.1} className="block text-fg-80" /> : null}
        <span className="mt-2 block text-fg-80">
          From <span className="price-figures text-gold-light">{formatMoney(category.lowestPrice)}</span>
        </span>
      </span>
    </Link>
  );
}
