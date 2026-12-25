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
        The button is placed here and not through the header's `action`, so that from 1024px it sits at
        the far right with its foot level with the lead's. Below that it is 40px under the lead.
      */}
      <div className="relative">
        <SectionHeader
          id="numbers-heading"
          align="split"
          leadStrong
          tag={text.tag}
          title={text.title}
          lead={text.lead}
        />
        <Reveal y={30} className="mt-10 flex w-full xs:w-auto lg:absolute lg:right-0 lg:bottom-0 lg:mt-0">
          <PillLink href={cta.href}>{cta.label}</PillLink>
        </Reveal>
      </div>

      {/* The rule sits 40px under the header, and the cards 40px under the rule. */}
      <div aria-hidden="true" className="rule-fade mt-10" />

      <RevealGroup as="ul" className={cn("mt-10 grid grid-cols-1 gap-2", shown.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "min-[50.625rem]:grid-cols-3")} delay={0.3} stagger={0.1}>
        {shown.map((card) => {
          const unit = card.suffix.trim().length <= SHORT_UNIT ? card.suffix : "";
          const word = unit ? "" : card.suffix;
          return (
            <RevealItem as="li" key={card.key} className="flex min-w-0">
              {/* As tall as its content, with 20px all round. */}
              <GlowCard glow="foot" className="flex w-full min-w-0 flex-col p-5">
                <p className="text-base leading-[1.4] text-fg-80">{card.label}</p>
                <p className="mt-4 text-numeral text-foil-numeral">
                  <CountUp value={card.value} suffix={unit} />
                  {word ? <span className="text-[0.5em]">{word}</span> : null}
                </p>
                <p className="mt-4 text-sm text-fg-80">{card.description}</p>
              </GlowCard>
            </RevealItem>
          );
        })}
      </RevealGroup>
    </section>
  );
}
