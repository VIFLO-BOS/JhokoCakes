import { cn } from "@/lib/utils";
import type { NumbersProps } from "@/components/home/front/types";
import { CountUp, Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { GlowCard } from "@/components/noir/surface";

/**
 * Slot 3 of the home page: real figures about the shop in the template's stat cards. The header
 * is left-aligned with the button at the far right of the lead's row (under the lead on a phone),
 * then a long fading rule, then the cards. Renders nothing with fewer than three cards.
 *
 * No space is added under the cards: the next section brings the template's distance itself.
 */

/** A unit of one or two letters ("hr") is set at the figure's size, as the template sets "48hr". A word (" days") is set at half size so the line still fits a narrow card. */
const SHORT_UNIT = 2;

export function Numbers({ text, cta, cards }: NumbersProps) {
  if (cards.length < 3) return null;
  const shown = cards.slice(0, 4);

  return (
    <section id="numbers" aria-labelledby="numbers-heading" className="container-site section-space">
      {/*
        The button is placed here and not through the header's `action`: on a phone the template keeps
        the lead at 20px and sets the button 120px under it (the header's own stack would put it 40px
        under a 16px lead). From 1024px it sits at the far right, its foot level with the lead's.
      */}
      <div className="relative">
        <SectionHeader
          id="numbers-heading"
          align="split"
          leadStrong
          tag={text.tag}
          title={text.title}
          lead={text.lead}
          leadClassName="text-[1.125rem] leading-[1.2] tracking-[-0.04em] min-[22.5rem]:text-[1.25rem]"
        />
        <Reveal y={30} className="mt-20 flex w-full min-[22.5rem]:mt-[7.5rem] xs:w-auto sm:mt-16 lg:absolute lg:right-0 lg:bottom-0 lg:mt-0">
          <PillLink href={cta.href}>{cta.label}</PillLink>
        </Reveal>
      </div>

      {/* The rule sits 42px under the button on a phone and 80px under the lead's row on a wide screen; the cards follow 43px and 84px under it. */}
      <div aria-hidden="true" className="rule-fade mt-[2.625rem] lg:mt-20" />

      <RevealGroup as="ul" className={cn("mt-[2.6875rem] grid grid-cols-1 gap-2 lg:mt-[5.25rem]", shown.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "min-[50.625rem]:grid-cols-3")} delay={0.3} stagger={0.1}>
        {shown.map((card) => {
          const unit = card.suffix.trim().length <= SHORT_UNIT ? card.suffix : "";
          const word = unit ? "" : card.suffix;
          return (
            <RevealItem as="li" key={card.key} className="flex min-w-0">
              {/* 24px at the sides and 32px above and below: measured on the template, whose label and description sit 7px further in than its side padding. */}
              <GlowCard glow="foot" className="flex min-h-[19.8125rem] w-full min-w-0 flex-col px-6 py-8">
                {/* Four across, the cards are narrowest between 1024px and 1150px: the label is a size smaller there so that it stays on one line and the four numerals share a baseline. */}
                <p className="text-[1.25rem] leading-[1.4] tracking-[-0.04em] text-fg-80 lg:max-[72rem]:text-[1.125rem] lg:max-[72rem]:leading-[1.5556]">{card.label}</p>
                {/* The template sets these figures in a wide monospaced face. Ours has tabular figures that are narrower, so they are spaced out to the same pitch (about 0.69em a figure). */}
                <p className="mt-6 text-numeral tracking-[0.08em] text-foil-numeral">
                  <CountUp value={card.value} suffix={unit} />
                  {word ? <span className="text-[0.5em]">{word}</span> : null}
                </p>
                <p className="mt-auto pt-6 text-fg-80">{card.description}</p>
              </GlowCard>
            </RevealItem>
          );
        })}
      </RevealGroup>
    </section>
  );
}
