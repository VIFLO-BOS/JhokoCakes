import { MessageSquareText, PackageCheck, Star, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ReviewsSwitcher } from "@/components/home/front/reviews-switcher";
import type { ReviewsProps } from "@/components/home/front/types";
import { BlurText, CountUp } from "@/components/motion/reveal";

/**
 * Slot 9 of the home page, the template's "Testimonials" section: a split header with three
 * round buttons at the right, then one testimonial as three cards (figures, photograph, quote).
 * Renders nothing when there is no published testimonial.
 *
 * The figures card is built here from the shop's real rating. The header, the buttons and the
 * two cards that change with the chosen testimonial are in `ReviewsSwitcher`.
 */
export function Reviews({ text, testimonials, rating, ratingLabels, noRating }: ReviewsProps) {
  if (testimonials.length === 0) return null;
  const rated = rating.count > 0;

  const stats = (
    // 20px of padding; 16px on the narrowest phones and while the three cards share a tablet's width.
    <div className="flex min-h-[18rem] min-w-0 flex-col card-noir border-hair-16 p-4 2xs:p-5 min-[50.625rem]:p-4 min-[67.5rem]:p-5">
      {rated ? (
        <>
          <StatTile icon={Star}>
            <p className={STAT_FIGURE}>
              <CountUp value={rating.average} className="text-gilt" />
            </p>
            <BlurText as="p" text={ratingLabels.average} delay={TEXT_DELAY} className="mt-2.5 text-fg-80" />
          </StatTile>
          <TileRule />
          <StatTile icon={MessageSquareText}>
            <p className={STAT_FIGURE}>
              <CountUp value={rating.count} className="text-gilt" />
            </p>
            <BlurText as="p" text={ratingLabels.count} delay={TEXT_DELAY} className="mt-2.5 text-fg-80" />
          </StatTile>
        </>
      ) : (
        // No reviews yet: the two tiles say so. No figure is shown.
        <>
          <StatTile icon={Star}>
            <p className="font-display text-xl leading-[1.2] font-medium tracking-[-0.02em] text-balance min-[67.5rem]:text-2xl">
              <BlurText text={noRating.title} unit="block" delay={TEXT_DELAY} className="text-gilt" />
            </p>
          </StatTile>
          <TileRule />
          <StatTile icon={PackageCheck}>
            <BlurText as="p" text={noRating.text} delay={TEXT_DELAY + 0.1} className="text-fg-80" />
          </StatTile>
        </>
      )}
    </div>
  );

  return (
    // 242px above this section on a wide screen: the template's one double gap.
    <section id="reviews" aria-labelledby="reviews-heading" className="container-site pt-30 min-[22.5rem]:pt-40 min-[50.625rem]:pt-[15.125rem]">
      <ReviewsSwitcher text={text} testimonials={testimonials} stats={stats} />
    </section>
  );
}

/** The stat figure: 40px on a wide screen, stepping down at 1440, 1080 and 810px to 28px on a phone. */
const STAT_FIGURE = "font-display text-[1.75rem] leading-[1.2] font-medium tracking-[-0.02em] min-[50.625rem]:text-[2rem] min-[67.5rem]:text-[2.25rem] min-[90rem]:text-[2.5rem]";

/** The three cards fade in half a second after they come into view (see `ReviewsSwitcher`): the tile text sharpens once they show. */
const TEXT_DELAY = 0.6;

/** One of the two tiles in the figures card: text at the left, a round icon at the right. */
function StatTile({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    // The text is inset 20px and the disc is 40px; the inset is smaller on a narrow phone and while the three cards share a tablet's width.
    <div className="flex min-h-[6.5rem] flex-1 items-center justify-between gap-3 rounded-lg bg-noir-tile px-4 py-4 min-[22.5rem]:gap-4 min-[22.5rem]:px-5 min-[50.625rem]:gap-3 min-[50.625rem]:px-4 min-[67.5rem]:gap-4 min-[67.5rem]:px-5">
      <div className="min-w-0">{children}</div>
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-noir text-fg">
        <Icon className="size-5" strokeWidth={1.5} />
      </span>
    </div>
  );
}

/** The hairline between the two tiles: gold at the left, gone by the right. */
function TileRule() {
  return (
    <div aria-hidden="true" className="flex h-6 shrink-0 items-center px-1">
      <div className="w-full rule-fade-start" />
    </div>
  );
}
