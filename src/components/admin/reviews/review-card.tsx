"use client";

import { Check, ExternalLink, MessageSquareReply, Pencil, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { formatInstant } from "@/lib/dates";
import type { Review } from "@/modules/reviews/types";
import { deleteReviewAction, moderateReviewAction, replyToReviewAction } from "@/modules/reviews/admin-actions";
import { StatusBadge } from "@/components/data/status-badge";
import { RatingStars } from "@/components/product/rating-stars";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CharCount, ConfirmAction, useAction } from "@/components/admin/catalog/shared";

const REPLY_MAX = 1000;

export type ReviewCardData = Pick<Review, "id" | "productId" | "productName" | "productSlug" | "orderId" | "authorName" | "rating" | "title" | "body" | "status" | "adminReply" | "repliedAt" | "createdAt" | "updatedAt">;

/**
 * One review in the moderation queue. Everything the customer wrote is shown as plain text
 * (React escapes it; line breaks are kept by CSS), never as HTML.
 */
export function ReviewCard({ review, canOpenOrders }: { review: ReviewCardData; canOpenOrders: boolean }) {
  const { pending, run } = useAction();
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const edited = review.updatedAt.getTime() - review.createdAt.getTime() > 60_000;

  const moderate = async (status: "approved" | "rejected") => {
    setBusy(status);
    await run(() => moderateReviewAction({ id: review.id, status }), {
      success: status === "approved" ? `Review published on ${review.productName}` : "Review hidden from the product page",
    });
    setBusy(null);
  };

  return (
    <article aria-labelledby={`review-${review.id}-title`} className="@container min-w-0 rounded-panel border border-line bg-white p-4 sm:p-5">
      <div className="flex min-w-0 flex-col gap-3 @xl:flex-row @xl:items-start @xl:justify-between">
        <div className="min-w-0">
          <h2 id={`review-${review.id}-title`} className="font-semibold break-anywhere text-espresso">
            {review.productSlug ? (
              <a href={`/product/${review.productSlug}`} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
                <span className="min-w-0 break-anywhere">{review.productName}</span>
                <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="sr-only">(product page, opens in a new tab)</span>
              </a>
            ) : (
              review.productName
            )}
          </h2>
          <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm text-cocoa">
            <RatingStars rating={review.rating} />
            <span className="break-anywhere">{review.authorName}</span>
            <span className="text-muted">
              {formatInstant(review.createdAt)}
              {edited ? ` · edited ${formatInstant(review.updatedAt, "date")}` : ""}
            </span>
          </p>
        </div>
        <StatusBadge kind="review" status={review.status} className="w-fit shrink-0" />
      </div>

      <div className="mt-4 min-w-0">
        {review.title ? <p className="font-semibold break-anywhere text-espresso">{review.title}</p> : null}
        <p className="mt-1 break-anywhere whitespace-pre-line text-espresso">{review.body}</p>
      </div>

      {canOpenOrders && review.orderId ? (
        <p className="mt-3 text-sm">
          <Link href={`/admin/orders/${review.orderId}`} className="inline-flex min-h-11 items-center font-medium text-cocoa underline decoration-line-strong underline-offset-4 hover:text-espresso">
            Open the order that qualifies it
          </Link>
        </p>
      ) : null}

      <ReplyEditor review={review} />

      <div className="mt-4 flex min-w-0 flex-col gap-2 border-t border-line pt-4 2xs:flex-row 2xs:flex-wrap 2xs:items-center">
        {review.status !== "approved" ? (
          <Button size="sm" className="min-h-11" loading={busy === "approved"} disabled={pending} onClick={() => void moderate("approved")}>
            <Check aria-hidden="true" />
            Approve
          </Button>
        ) : null}
        {review.status !== "rejected" ? (
          <Button variant="secondary" size="sm" className="min-h-11" loading={busy === "rejected"} disabled={pending} onClick={() => void moderate("rejected")}>
            <X aria-hidden="true" />
            Reject
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" className="min-h-11 text-danger 2xs:ml-auto" disabled={pending} onClick={() => setConfirmDelete(true)}>
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
        <ConfirmAction
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this review?"
          description={`${review.authorName}'s ${review.rating}-star review of ${review.productName} is removed for good, with any reply, and the product's rating is recalculated. To hide it but keep it, reject it instead.`}
          confirmLabel="Delete review"
          action={() => deleteReviewAction({ id: review.id })}
          success="Review deleted"
        />
      </div>
    </article>
  );
}

function ReplyEditor({ review }: { review: ReviewCardData }) {
  const id = useId();
  const { pending, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.adminReply ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = async (value: string) => {
    if (value.trim().length > REPLY_MAX) {
      setError(`Keep the reply under ${REPLY_MAX.toLocaleString("en-NG")} characters.`);
      return;
    }
    setError(null);
    const ok = await run(() => replyToReviewAction({ id: review.id, reply: value }), {
      success: value.trim() ? "Reply saved" : "Reply removed",
      onFail: (failure) => setError(failure.fieldErrors?.reply?.[0] ?? failure.message),
    });
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <form
        noValidate
        className="mt-4 grid min-w-0 gap-2 rounded-control border border-line bg-ivory/60 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save(text);
        }}
      >
        <Label htmlFor={id}>Reply from Jhoko Cakes</Label>
        <p id={`${id}-hint`} className="text-sm text-muted">
          Shown under the review on the product page once the review is approved.
        </p>
        <Textarea
          id={id}
          value={text}
          rows={3}
          onChange={(event) => setText(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={[`${id}-hint`, error ? `${id}-error` : null].filter(Boolean).join(" ")}
          autoFocus
        />
        <CharCount value={text.trim()} max={REPLY_MAX} className="justify-self-end" />
        {error ? (
          <p id={`${id}-error`} role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 xs:flex-row xs:justify-end">
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11"
            disabled={pending}
            onClick={() => {
              setText(review.adminReply ?? "");
              setError(null);
              setEditing(false);
            }}
          >
            Cancel
          </Button>
          <Button type="submit" size="sm" className="min-h-11" loading={pending} disabled={!text.trim() && !review.adminReply}>
            Save reply
          </Button>
        </div>
      </form>
    );
  }

  if (!review.adminReply) {
    return (
      <Button variant="ghost" size="sm" className="mt-3 min-h-11" onClick={() => setEditing(true)}>
        <MessageSquareReply aria-hidden="true" />
        Reply
      </Button>
    );
  }

  return (
    <div className="mt-4 min-w-0 rounded-control border-l-2 border-champagne bg-ivory p-3">
      <p className="text-sm font-semibold text-espresso">
        Your reply
        {review.repliedAt ? <span className="font-normal text-muted"> · {formatInstant(review.repliedAt)}</span> : null}
      </p>
      <p className="mt-1 text-sm break-anywhere whitespace-pre-line text-espresso">{review.adminReply}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="min-h-11"
          onClick={() => {
            setText(review.adminReply ?? "");
            setEditing(true);
          }}
        >
          <Pencil aria-hidden="true" />
          Edit reply
        </Button>
        <Button variant="ghost" size="sm" className="min-h-11 text-danger" loading={pending} onClick={() => void save("")}>
          Remove reply
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
