"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Star } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BrandSymbol } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";
import type { ReviewCard, SectionText } from "@/components/home/front/types";
import { BlurText, Reveal, pace, springMed } from "@/components/motion/reveal";
import { SectionHeader } from "@/components/noir/section-header";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

/** What reduced motion gets in place of a spring: a short fade. */
const FADE_ONLY = { duration: 0.2, ease: "linear" } as const;

/** The three cards fade in half a second after they come into view: the text inside starts sharpening once they show. */
const TRIO_DELAY = 0.5;

/** A quote longer than this is shown plainly: a long paragraph sharpening word by word is tiring. */
const BLUR_QUOTE_MAX_WORDS = 30;

/**
 * The header's lead below 810px, where the template sets a left-aligned lead larger, heavier and
 * brighter: 20px on 24px, medium, 80% white (18px on the narrowest phones).
 */
const PHONE_LEAD =
  "max-[50.5625rem]:text-[1.125rem] max-[50.5625rem]:leading-[1.2] max-[50.5625rem]:font-medium max-[50.5625rem]:text-fg-80 max-[50.5625rem]:min-[22.5rem]:text-[1.25rem]";

/**
 * The part of the reviews section that changes: the three round buttons in the header choose a
 * testimonial, and the photograph card and the quote card show it. The figures card comes in
 * ready-made as `stats` and never changes.
 *
 * The buttons are real buttons (the chosen one is `aria-pressed`), and the quote card is a
 * polite live region, so a screen reader hears the new quote after choosing. Nothing moves by
 * itself: the testimonial changes only when a button is pressed.
 */
export function ReviewsSwitcher({ text, testimonials, stats }: { text: SectionText; testimonials: ReviewCard[]; stats: ReactNode }) {
  const [chosen, setChosen] = useState(0);
  // The text effect is an entrance: it runs for the testimonial the section opens with, not again on every switch.
  const [switched, setSwitched] = useState(false);
  const reduce = useReducedMotion();
  const current = testimonials[chosen] ?? testimonials[0];
  if (!current) return null;
  const swap = reduce ? FADE_ONLY : springMed;

  // Seeded samples share one placeholder author, so their initials would all read the same: number the buttons instead.
  const firstAuthor = testimonials[0]?.authorName;
  const numbered = testimonials.every((item) => item.isSample && !item.portrait && item.authorName === firstAuthor);

  // One testimonial needs no chooser: a single button would do nothing.
  const chooser =
    testimonials.length > 1 ? (
      <div role="group" aria-label="Choose a review" className="flex gap-2 min-[22.5rem]:gap-3">
        {testimonials.map((item, index) => {
          const selected = index === chosen;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={selected}
              aria-label={`Review ${index + 1} of ${testimonials.length}, by ${item.authorName}`}
              onClick={() => {
                if (index !== chosen) setSwitched(true);
                setChosen(index);
              }}
              className={cn(
                "relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border bg-noir-tile transition-[border-color,opacity,filter] duration-300 min-[22.5rem]:size-20",
                // As in the template, the chosen one is in full colour and the others are greyed back.
                selected ? "border-gold-bright" : "border-hair-10 opacity-55 grayscale hover:opacity-90",
              )}
            >
              {item.portrait ? (
                <MediaImg image={item.portrait} fill sizes="80px" alt="" />
              ) : (
                <span aria-hidden="true" className={cn("font-display text-xl font-medium tracking-[-0.02em] min-[22.5rem]:text-2xl", selected ? "text-gold-light" : "text-fg")}>
                  {numbered ? index + 1 : item.initials}
                </span>
              )}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <>
      {/* From 810px, where the template leaves its phone layout, the chooser sits at the far right, its foot level
          with the lead's last line. It is laid out beside the header and not inside it, so its height never pushes
          the lead away from the heading. */}
      <div className="flex flex-col gap-10 min-[50.625rem]:flex-row min-[50.625rem]:items-end min-[50.625rem]:justify-between">
        <SectionHeader
          id="reviews-heading"
          tag={text.tag}
          title={text.title}
          lead={text.lead}
          align="split"
          className="min-w-0 min-[67.5rem]:[&_h2]:max-w-[37.5rem]"
          leadClassName={cn("max-w-[30.25rem]", PHONE_LEAD)}
        />
        {chooser ? (
          <Reveal y={30} className="shrink-0">
            {chooser}
          </Reveal>
        ) : null}
      </div>

      {/* The template's testimonial block fades in, without a rise. */}
      <motion.div
        data-reveal=""
        className="mt-20 grid gap-2 min-[50.625rem]:grid-cols-3"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={reduce ? FADE_ONLY : { ...springMed, delay: pace(TRIO_DELAY) }}
      >
        {stats}

        <div className="relative min-h-[23.75rem] min-w-0 overflow-hidden rounded-2xl bg-noir-raised">
          <AnimatePresence initial={false}>
            <motion.div key={current.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={swap}>
              <PhotoCard item={current} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div aria-live="polite" aria-atomic="true" className="flex min-h-[23.75rem] min-w-0 flex-col card-noir border-hair-16 p-6 glow-foot">
          <AnimatePresence mode="wait" initial={false}>
            <motion.figure
              key={current.id}
              className="flex flex-1 flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15, ease: "linear" } }}
              transition={swap}
            >
              <QuoteCard item={current} entrance={!switched} />
            </motion.figure>
          </AnimatePresence>
        </div>
      </motion.div>
    </>
  );
}

/** The photograph card, with a small chip at its lower left that says whose photograph it is. */
function PhotoCard({ item }: { item: ReviewCard }) {
  // The testimonial's own picture shows its author. A borrowed one is a photograph from the shop.
  const own = item.portrait !== null;
  return (
    <>
      {item.photo ? (
        <MediaImg image={item.photo} fill sizes="(min-width: 90rem) 432px, (min-width: 64rem) 33vw, 100vw" alt={own ? undefined : ""} />
      ) : (
        <div aria-hidden="true" className="grid size-full place-items-center">
          <BrandSymbol size={72} tone="light" />
        </div>
      )}
      {item.photo ? (
        <p className="absolute bottom-[1.375rem] left-4 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-noir/75 py-1 pr-4 pl-1 text-fg min-[22.5rem]:left-6 min-[22.5rem]:max-w-[calc(100%-3rem)]">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-hair-16 bg-noir-tile text-xs font-medium text-gold-light">
            {own ? item.initials : <BrandSymbol size={18} tone="light" />}
          </span>
          <span className="truncate">{own ? item.authorName : SITE_NAME}</span>
        </p>
      ) : null}
    </>
  );
}

/**
 * Stars, the quote, then the name and detail pinned to the foot of the card. With `entrance`, the
 * text sharpens as the template's does: the quote and the detail word by word, the name letter by
 * letter with its gradient word arriving as one piece (a gradient cannot be split into letters).
 */
function QuoteCard({ item, entrance }: { item: ReviewCard; entrance: boolean }) {
  const words = item.authorName.trim().split(/\s+/);
  const lastWord = words.length > 1 ? words.pop() : undefined;
  const firstWords = words.join(" ");
  const quote = `“${item.quote}”`;
  const quoteClasses = "mt-[2.4375rem] text-xl leading-[1.2] font-medium tracking-[-0.04em] break-anywhere text-fg-80";
  const blurQuote = entrance && item.quote.trim().split(/\s+/).length <= BLUR_QUOTE_MAX_WORDS;
  const nameDelay = TRIO_DELAY + 0.2;
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div role="img" aria-label={`${item.rating} out of 5 stars`} className="flex gap-[3px] text-gold-bright">
          {Array.from({ length: 5 }, (_, index) => (
            <Star key={index} aria-hidden="true" className={cn("size-[1.0625rem]", index < item.rating ? "fill-current" : "text-fg/25")} strokeWidth={1.5} />
          ))}
        </div>
        {/* Seeded placeholders are labelled, and are never shown on a production deployment. */}
        {item.isSample ? <span className="-my-1.5 inline-flex min-h-7 shrink-0 items-center rounded-full border border-hair-16 bg-noir/70 px-3 text-sm text-fg-80">Sample</span> : null}
      </div>
      <blockquote className={quoteClasses}>{blurQuote ? <BlurText text={quote} delay={TRIO_DELAY + 0.1} /> : quote}</blockquote>
      <figcaption className="mt-auto pt-8">
        {/* As in the template, the last word of the name runs from white into the accent. */}
        <p className="text-item-title break-anywhere text-fg">
          {entrance ? <BlurText text={firstWords} unit="char" delay={nameDelay} /> : firstWords}
          {lastWord ? (
            <>
              {" "}
              {entrance ? <BlurText text={lastWord} unit="block" delay={nameDelay + firstWords.length * 0.03} className="text-gilt" /> : <span className="text-gilt">{lastWord}</span>}
            </>
          ) : null}
        </p>
        {item.authorDetail ? (
          entrance ? (
            <BlurText as="p" text={item.authorDetail} delay={nameDelay + 0.1} className="mt-4 break-anywhere text-fg-80" />
          ) : (
            <p className="mt-4 break-anywhere text-fg-80">{item.authorDetail}</p>
          )
        ) : null}
      </figcaption>
    </>
  );
}
