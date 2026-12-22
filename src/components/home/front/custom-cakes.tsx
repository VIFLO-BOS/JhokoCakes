import type { CSSProperties } from "react";
import { CustomCakesDecor } from "@/components/home/front/custom-cakes-decor";
import type { CustomCakesProps } from "@/components/home/front/types";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { PillLink } from "@/components/noir/pill-button";

/** A lead longer than this is shown plainly: a long paragraph sharpening word by word is tiring. */
const BLUR_LEAD_MAX_WORDS = 30;

/**
 * Slot 5 of the home page: the custom-cake panel (the template's "More content, less chaos").
 * One bordered panel with the curtain streaks and, from 768px, the bright band down its right
 * edge. Left: a two-line heading (the second line dimmer), the lead, and the button low in the
 * column. Right: the three steps as cards.
 *
 * From 810px (where the template's layouts change) the panel is two columns and the cards are
 * sticky: they stack like a deck as the page scrolls. The first holds 20px from the top of the
 * screen, the second 40px, and the third slides up over both. Those are the template's own
 * offsets. The three cards share one height, so the last one covers the two it slides over.
 * Below 810px they are a plain column (from 768px the panel keeps 48px free at the right, so the
 * cards end where the band begins, as they do on a wide screen). Sticky needs every ancestor up
 * to the page to be free of `overflow: hidden`, so the section only clips sideways.
 */
export function CustomCakes({ title, titleDim, lead, cta, steps }: CustomCakesProps) {
  const leadClasses = "mt-4 max-w-[24rem] text-fg-80 min-[50.625rem]:mt-10";
  return (
    <section id="custom-cakes" aria-labelledby="custom-cakes-heading" className="relative overflow-x-clip pt-[3.875rem] min-[50.625rem]:pt-25">
      <CustomCakesDecor />
      <Reveal delay={0.3} amount={0.2} className="container-site-narrow relative">
        <div className="panel-bg relative rounded-2xl border border-hair-12 p-3 2xs:p-4 md:pr-12 min-[50.625rem]:grid min-[50.625rem]:grid-cols-[minmax(0,1fr)_19.875rem] min-[50.625rem]:gap-8 min-[50.625rem]:p-8 min-[50.625rem]:pr-12 min-[67.5rem]:gap-12 min-[67.5rem]:p-12">
          {/* The light the bright band throws to its left, in two steps like the folds of a curtain. Only where the band is drawn (from 768px). */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-12 hidden w-[8.25rem] bg-[linear-gradient(270deg,rgb(122_78_18/0.34)_0,rgb(122_78_18/0.34)_64px,rgb(122_78_18/0.14)_66px,rgb(122_78_18/0.14)_130px,transparent_132px)] [mask-image:linear-gradient(180deg,#000_0%,rgb(0_0_0/0.55)_100%)] md:block"
          />
          <StarField count={16} seed={5} twinkle glints={5} />

          <div className="relative flex min-w-0 flex-col py-6 min-[50.625rem]:justify-between min-[50.625rem]:py-[4.1875rem]">
            <div>
              <h3 id="custom-cakes-heading" className="text-panel">
                <BlurText text={title} className="block text-fg" />
                {titleDim ? (
                  <>
                    {" "}
                    <BlurText text={titleDim} delay={0.15} className="block text-fg-60" />
                  </>
                ) : null}
              </h3>
              {lead.trim().split(/\s+/).length <= BLUR_LEAD_MAX_WORDS ? <BlurText as="p" text={lead} delay={0.1} className={leadClasses} /> : <p className={leadClasses}>{lead}</p>}
            </div>
            <Reveal y={30} className="mt-16 flex w-full xs:w-auto min-[50.625rem]:mt-10">
              <PillLink href={cta.href}>{cta.label}</PillLink>
            </Reveal>
          </div>

          {/* Equal rows: every card is as tall as the tallest. */}
          <ol className="relative mt-9 grid min-w-0 auto-rows-fr grid-cols-1 gap-2.5 pb-[1.375rem] min-[50.625rem]:mt-0 min-[50.625rem]:pb-0">
            {steps.map((step, index) => (
              <li
                key={step.title}
                // The last card has no offset: it never holds, it only slides over the two before it.
                style={{ "--stick": index === steps.length - 1 ? "0px" : `${(index + 1) * 20}px` } as CSSProperties}
                className="relative z-[1] rounded-[0.625rem] border border-hair-05 bg-noir-sunken bg-[radial-gradient(72%_58%_at_6%_0%,rgb(var(--glow)/0.4),rgb(var(--glow)/0.12)_45%,transparent_72%)] p-5 min-[50.625rem]:sticky min-[50.625rem]:top-(--stick)"
              >
                <span
                  aria-hidden="true"
                  className="grid size-6 place-items-center rounded-full bg-[linear-gradient(180deg,var(--color-gold-hi)_0%,var(--color-gold-bright)_34%,var(--color-gold)_62%,var(--color-gold-shade)_100%)] font-display text-sm leading-none font-semibold text-gold-ink"
                >
                  {index + 1}
                </span>
                <div aria-hidden="true" className="rule-fade-start mt-[1.875rem] w-[86.7%]" />
                <h4 className="text-item-title mt-9 text-fg">
                  <BlurText text={step.title} unit="char" />
                </h4>
                <BlurText as="p" text={step.text} delay={0.1} className="mt-5 text-fg-80" />
              </li>
            ))}
          </ol>
        </div>
      </Reveal>
    </section>
  );
}
