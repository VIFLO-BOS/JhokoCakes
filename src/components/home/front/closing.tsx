import type { ClosingProps } from "@/components/home/front/types";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { StarField } from "@/components/noir/backdrops";
import { PillLink } from "@/components/noir/pill-button";

/**
 * Slot 13 of the home page: the closing card. One bordered card the width of the container, with
 * the curtain folds lit from the top right, a glow rising from the bottom left, film grain, and a
 * few stars and glints. Inside, centred: the heading, the lead in the heavier style, one gold
 * button and a small line of facts.
 *
 * The card keeps the template's height (494px; 484px on a phone) and centres its content, so a
 * lead that fits on one line does not make the card shorter than the template's.
 *
 * The space above is set here and not with `section-space`: on a phone the template puts the card
 * closer to the occasion tiles than one section is to the next (142px under the tiles, of which
 * the tiles' two-line labels and the row's own padding take 56px). The footer brings the space below.
 */
export function Closing({ title, lead, cta, note }: ClosingProps) {
  return (
    <section id="order" aria-labelledby="order-heading" className="container-site pt-[5.35rem] min-[50.625rem]:pt-[7.5rem]">
      <div className="closing-bg grain relative flex min-h-[30.25rem] flex-col items-center justify-center overflow-clip rounded-2xl border border-hair-12 px-4 py-11 text-center min-[50.625rem]:min-h-[30.875rem] md:px-8">
        <StarField count={16} seed={11} twinkle glints={9} />
        <div className="relative flex w-full min-w-0 flex-col items-center">
          {/* On a phone the template sets this heading at 24px, far below its other headings; from 810px it is a full section heading in the template's 720px box at 72px (kept in em, so it breaks the same way at every width). Between 640px and 810px it is 32px, so it does not look lost in a wide card. */}
          <BlurText
            as="h2"
            id="order-heading"
            text={title}
            className="max-w-[45rem] font-display text-[1.5rem] leading-[1.25] font-medium tracking-[-0.03em] text-balance break-anywhere text-fg sm:text-[2rem] min-[50.625rem]:max-w-[10em] min-[50.625rem]:text-section"
          />
          <BlurText as="p" text={lead} delay={0.2} className="mt-10 max-w-[45rem] text-lead leading-[1.2] font-medium text-fg-80" />
          <Reveal className="mt-15 flex w-full justify-center">
            {/* Full width of the card on a phone, as in the template (its phone layout runs to 810px; from 640px ours is its natural width, which sits better in a wide card). */}
            <PillLink href={cta.href} full={false} className="w-full sm:w-auto">
              {cta.label}
            </PillLink>
          </Reveal>
          {note ? <BlurText as="p" text={note} delay={0.5} className="mt-8 max-w-full text-sm leading-[1.4] break-anywhere text-fg/70" /> : null}
        </div>
      </div>
    </section>
  );
}
