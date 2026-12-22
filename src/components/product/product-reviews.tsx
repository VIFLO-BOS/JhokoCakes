import { formatInstant } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import type { RatingSummary, Review } from "@/modules/reviews/types";
import { Paragraphs } from "@/components/data/markdown";
import { BlurText, Reveal } from "@/components/motion/reveal";
import { SectionHeader } from "@/components/noir/section-header";
import { TagPill } from "@/components/noir/tag-pill";
import { RatingStars } from "@/components/product/rating-stars";

/**
 * Approved reviews for a product: the average, how the ratings are spread, and each review
 * with the bakery's reply when there is one. Reviews only come from customers whose order
 * containing the product was completed, and the empty state says so.
 *
 * Without reviews the section is one quiet panel, not a full header over an empty box: there is
 * nothing to announce yet.
 */

const FIRST_SHOWN = 6;

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="flex min-w-0 flex-col gap-3 border-b border-hair-10 py-6 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <RatingStars rating={review.rating} />
        <p className="text-sm text-fg-60">
          <span className="font-medium break-anywhere text-fg-80">{review.authorName}</span> · <time dateTime={review.createdAt.toISOString()}>{formatInstant(review.createdAt, "date")}</time>
        </p>
      </div>
      {review.title ? <h3 className="text-item-title text-fg">{review.title}</h3> : null}
      <Paragraphs text={review.body} className="max-w-[68ch] gap-3 text-fg-80" />
      {review.adminReply ? (
        <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-hair-10 bg-noir-tile p-4 sm:ml-6">
          <p className="text-sm font-medium text-fg">
            Reply from Jhoko Cakes
            {review.repliedAt ? <span className="font-normal text-fg-60"> · {formatInstant(review.repliedAt, "date")}</span> : null}
          </p>
          <Paragraphs text={review.adminReply} className="max-w-[68ch] gap-2 text-fg-80" />
        </div>
      ) : null}
    </li>
  );
}

export function ProductReviews({ reviews, summary, productName }: { reviews: Review[]; summary: RatingSummary; productName: string }) {
  const first = reviews.slice(0, FIRST_SHOWN);
  const rest = reviews.slice(FIRST_SHOWN);

  if (summary.count === 0) {
    return (
      <section id="reviews" aria-labelledby="reviews-heading" className="container-site section-space">
        <Reveal className="card-noir flex min-w-0 flex-col items-start gap-x-12 gap-y-6 p-5 min-[22.5rem]:p-6 min-[50.625rem]:flex-row min-[50.625rem]:items-center min-[50.625rem]:justify-between min-[50.625rem]:p-10">
          <div className="flex min-w-0 flex-col items-start">
            <TagPill>Reviews</TagPill>
            <BlurText as="h2" id="reviews-heading" text="No reviews yet" className="mt-5 text-panel text-fg" />
          </div>
          <p className="max-w-[34rem] text-lead text-fg-60">
            Only customers who have ordered and received <span className="break-anywhere text-fg-80">{productName}</span> can review it. Once your order is completed you can write a review from your account.
          </p>
        </Reveal>
      </section>
    );
  }

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="container-site section-space">
      <SectionHeader id="reviews-heading" tag="Reviews" title="What customers have said" lead="Written by customers after their orders." />

      <div className="mt-[3.25rem] grid min-w-0 gap-10 min-[50.625rem]:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] min-[50.625rem]:gap-12 min-[67.5rem]:gap-16">
        <Reveal className="card-noir glow-foot flex min-w-0 flex-col gap-6 self-start p-5 min-[22.5rem]:p-6 min-[67.5rem]:p-8">
          <div className="flex min-w-0 flex-wrap items-end gap-x-4 gap-y-3">
            <p className="text-numeral text-foil-numeral">{summary.average.toFixed(1)}</p>
            <div className="flex flex-col gap-1.5">
              <RatingStars rating={summary.average} />
              <p className="text-sm text-fg-60">Based on {pluralise(summary.count, "review")}</p>
            </div>
          </div>
          <dl className="flex flex-col gap-2.5">
            {[5, 4, 3, 2, 1].map((stars) => {
              const amount = summary.distribution[stars - 1] ?? 0;
              const share = summary.count > 0 ? Math.round((amount / summary.count) * 100) : 0;
              return (
                <div key={stars} className="grid grid-cols-[3.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm text-fg-60">
                  <dt>{stars} star</dt>
                  <dd className="contents">
                    <span aria-hidden className="h-2 overflow-hidden rounded-full bg-noir-tile">
                      <span className="block h-full rounded-full bg-gold-bright" style={{ width: `${share}%` }} />
                    </span>
                    <span className="text-right text-fg-80 tabular-nums">{amount}</span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </Reveal>

        <Reveal className="min-w-0" delay={0.4}>
          <ul className="flex min-w-0 flex-col">
            {first.map((review) => (
              <ReviewItem key={review.id} review={review} />
            ))}
          </ul>
          {rest.length > 0 ? (
            <details className="group mt-6 border-t border-hair-10 pt-2">
              <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded-[4px] font-medium text-fg-80 underline decoration-hair-35 underline-offset-4 transition-colors duration-200 group-open:hidden hover:text-gold-bright hover:decoration-gold-bright">
                Show {pluralise(rest.length, "more review")}
              </summary>
              <ul className="flex min-w-0 flex-col pt-4">
                {rest.map((review) => (
                  <ReviewItem key={review.id} review={review} />
                ))}
              </ul>
            </details>
          ) : null}
        </Reveal>
      </div>
    </section>
  );
}
