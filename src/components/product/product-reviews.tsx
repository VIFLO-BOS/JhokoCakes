import { MessageSquareText } from "lucide-react";
import { formatInstant } from "@/lib/dates";
import { pluralise } from "@/lib/utils";
import type { RatingSummary, Review } from "@/modules/reviews/types";
import { SectionHeading } from "@/components/brand/section-heading";
import { EmptyState } from "@/components/data/empty-state";
import { Paragraphs } from "@/components/data/markdown";
import { RatingStars } from "@/components/product/rating-stars";

/**
 * Approved reviews for a product: the average, how the ratings are spread, and each review
 * with the bakery's reply when there is one. Reviews only come from customers whose order
 * containing the product was completed, and the empty state says so.
 */

const FIRST_SHOWN = 6;

function ReviewItem({ review }: { review: Review }) {
  return (
    <li className="flex min-w-0 flex-col gap-3 border-b border-line py-6 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <RatingStars rating={review.rating} />
        <p className="text-sm text-muted">
          <span className="break-anywhere font-medium text-cocoa">{review.authorName}</span> · <time dateTime={review.createdAt.toISOString()}>{formatInstant(review.createdAt, "date")}</time>
        </p>
      </div>
      {review.title ? <h3 className="text-title break-anywhere text-espresso">{review.title}</h3> : null}
      <Paragraphs text={review.body} className="max-w-[68ch] gap-3 text-cocoa" />
      {review.adminReply ? (
        <div className="ml-0 flex min-w-0 flex-col gap-1.5 rounded-panel bg-ivory-deep p-4 sm:ml-6">
          <p className="text-sm font-semibold text-espresso">
            Reply from Jhoko Cakes
            {review.repliedAt ? <span className="font-normal text-muted"> · {formatInstant(review.repliedAt, "date")}</span> : null}
          </p>
          <Paragraphs text={review.adminReply} className="gap-2 text-sm text-cocoa" />
        </div>
      ) : null}
    </li>
  );
}

export function ProductReviews({ reviews, summary, productName }: { reviews: Review[]; summary: RatingSummary; productName: string }) {
  const first = reviews.slice(0, FIRST_SHOWN);
  const rest = reviews.slice(FIRST_SHOWN);

  return (
    <section id="reviews" aria-labelledby="reviews-heading" className="container-page section-y scroll-mt-24">
      <SectionHeading id="reviews-heading" eyebrow="Reviews" heading="What customers say" />

      {summary.count === 0 ? (
        <EmptyState
          className="mx-auto mt-10 max-w-2xl sm:mt-14"
          icon={<MessageSquareText />}
          title="No reviews yet"
          description={`Reviews come only from customers who have ordered and received ${productName}. Once your order is completed you can review it from your account.`}
        />
      ) : (
        <div className="mt-10 grid min-w-0 gap-10 sm:mt-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)] lg:gap-16">
          <div className="flex min-w-0 flex-col gap-5 self-start rounded-card bg-blush p-6 sm:p-8">
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
              <p className="font-serif text-5xl font-medium leading-none text-espresso">{summary.average.toFixed(1)}</p>
              <div className="flex flex-col gap-1">
                <RatingStars rating={summary.average} />
                <p className="text-sm text-cocoa">Based on {pluralise(summary.count, "review")}</p>
              </div>
            </div>
            <dl className="flex flex-col gap-2">
              {[5, 4, 3, 2, 1].map((stars) => {
                const amount = summary.distribution[stars - 1] ?? 0;
                const share = summary.count > 0 ? Math.round((amount / summary.count) * 100) : 0;
                return (
                  <div key={stars} className="grid grid-cols-[3.25rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm text-cocoa">
                    <dt>{stars} star</dt>
                    <dd className="contents">
                      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-white">
                        <span className="block h-full rounded-full bg-champagne-ink" style={{ width: `${share}%` }} />
                      </span>
                      <span className="text-right tabular-nums">{amount}</span>
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <div className="min-w-0">
            <ul className="flex min-w-0 flex-col">
              {first.map((review) => (
                <ReviewItem key={review.id} review={review} />
              ))}
            </ul>
            {rest.length > 0 ? (
              <details className="group mt-6 border-t border-line pt-2">
                <summary className="flex min-h-11 w-fit items-center rounded-sm font-semibold text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso group-open:hidden">
                  Show {pluralise(rest.length, "more review")}
                </summary>
                <ul className="flex min-w-0 flex-col pt-4">
                  {rest.map((review) => (
                    <ReviewItem key={review.id} review={review} />
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
