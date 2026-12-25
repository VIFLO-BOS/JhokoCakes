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
 * column. Right: the three steps as short rows, the number beside the text, so the panel is no
 * taller than the steps need. From 810px (where the template's layouts change) the two stand side
 * by side; below that the steps follow the button. From 768px the panel keeps the band free.
 */
export function CustomCakes({ title, titleDim, lead, cta, steps }: CustomCakesProps) {
  const leadClasses = "mt-4 max-w-[24rem] text-fg-80 ";
  return (
    <section id="custom-cakes" aria-labelledby="custom-cakes-heading" className="relative overflow-x-clip pt-[3.875rem] min-[50.625rem]:pt-25">
      <CustomCakesDecor />
      <Reveal delay={0.3} amount={0.2} className="container-site-narrow relative">
        <div className="panel-bg relative rounded-2xl border border-hair-12 p-3 2xs:p-4 md:pr-16 min-[50.625rem]:grid min-[50.625rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] min-[50.625rem]:gap-8 min-[50.625rem]:p-6 min-[50.625rem]:pr-[4.5rem] min-[67.5rem]:gap-10">
          {/* The light the bright band throws to its left, in two steps like the folds of a curtain. Only where the band is drawn (from 768px). */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-12 hidden w-[8.25rem] bg-[linear-gradient(270deg,rgb(122_78_18/0.34)_0,rgb(122_78_18/0.34)_64px,rgb(122_78_18/0.14)_66px,rgb(122_78_18/0.14)_130px,transparent_132px)] [mask-image:linear-gradient(180deg,#000_0%,rgb(0_0_0/0.55)_100%)] md:block"
          />
          <StarField count={16} seed={5} twinkle glints={5} />

          <div className="relative flex min-w-0 flex-col py-4 min-[50.625rem]:justify-between min-[50.625rem]:p-3">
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
            <Reveal y={30} className="mt-8 flex w-full xs:w-auto">
              <PillLink href={cta.href}>{cta.label}</PillLink>
            </Reveal>
          </div>

          {/* Side by side with the heading, every row is as tall as the tallest. */}
          <ol className="relative mt-4 grid min-w-0 grid-cols-1 gap-2.5 min-[50.625rem]:mt-0 min-[50.625rem]:auto-rows-fr">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex items-start gap-3.5 rounded-[0.625rem] border border-hair-05 bg-noir-sunken bg-[radial-gradient(72%_58%_at_6%_0%,rgb(var(--glow)/0.4),rgb(var(--glow)/0.12)_45%,transparent_72%)] p-4"
              >
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-[linear-gradient(180deg,var(--color-gold-hi)_0%,var(--color-gold-bright)_34%,var(--color-gold)_62%,var(--color-gold-shade)_100%)] font-display text-sm leading-none font-semibold text-gold-ink"
                >
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <h4 className="text-item-title text-fg">
                    <BlurText text={step.title} unit="char" />
                  </h4>
                  <BlurText as="p" text={step.text} delay={0.1} className="mt-1.5 text-fg-80" />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Reveal>
    </section>
  );
}
