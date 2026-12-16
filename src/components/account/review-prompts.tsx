"use client";

import Link from "next/link";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { saveReview } from "@/modules/customers/actions";
import type { Reviewable } from "@/modules/reviews";
import { reviewInputSchema } from "@/modules/reviews/types";
import { TextField, TextareaField } from "@/components/forms/field";
import { FormRootError, applyActionErrors, useZodForm } from "@/components/forms/form";
import { SubmitButton } from "@/components/forms/submit-button";
import { StatusBadge } from "@/components/data/status-badge";
import { RatingStars } from "@/components/product/rating-stars";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

/**
 * Review prompts on a completed order: one per product, whichever order it came from. A product
 * already reviewed shows that review, which can be edited (it then waits for approval again).
 */

const RATING_WORDS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"] as const;

function RatingInput({ value, onChange, error, name }: { value: number; onChange: (rating: number) => void; error?: string; name: string }) {
  const id = useId();
  return (
    <fieldset className="min-w-0" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-sm font-medium text-espresso">
        Your rating<span aria-hidden="true" className="text-danger">{" *"}</span>
      </legend>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((rating) => (
            <label key={rating} className="grid size-11 cursor-pointer place-items-center rounded-full text-champagne-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-espresso">
              <input type="radio" name={name} value={rating} checked={value === rating} onChange={() => onChange(rating)} className="sr-only" aria-invalid={error ? true : undefined} />
              <Star aria-hidden className={cn("size-6", rating <= value ? "fill-current" : "opacity-40")} />
              <span className="sr-only">
                {rating} {rating === 1 ? "star" : "stars"}, {RATING_WORDS[rating]}
              </span>
            </label>
          ))}
        </div>
        {value > 0 ? <span className="text-sm text-cocoa">{RATING_WORDS[value]}</span> : null}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

function ReviewForm({ item, onDone }: { item: Reviewable; onDone: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const form = useZodForm(reviewInputSchema, {
    defaultValues: { productId: item.productId, rating: item.existing?.rating ?? 0, title: item.existing?.title ?? "", body: item.existing?.body ?? "" },
  });
  const rating = form.watch("rating") ?? 0;

  const onSubmit = form.handleSubmit((values) =>
    start(async () => {
      const result = await saveReview(values);
      if (!result.ok) {
        applyActionErrors(form, result);
        toast.error(result.message);
        return;
      }
      toast.success("Thank you. Your review will appear once our team has checked it.");
      onDone();
      router.refresh();
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 grid min-w-0 gap-4 rounded-panel border border-line bg-ivory p-3 2xs:p-4">
      <RatingInput
        name={`rating-${item.productId}`}
        value={rating}
        onChange={(next) => form.setValue("rating", next, { shouldValidate: form.formState.isSubmitted, shouldDirty: true })}
        error={form.formState.errors.rating?.message}
      />
      <TextField form={form} name="title" label="Headline" optional maxLength={120} placeholder="Sum it up in a few words" />
      <TextareaField form={form} name="body" label="Your review" required rows={4} maxLength={2000} hint="What did you enjoy? How was it for the occasion? At least 10 characters." />
      <FormRootError form={form} />
      <div className="flex flex-col gap-2 2xs:flex-row 2xs:flex-wrap">
        <SubmitButton pending={pending}>{item.existing ? "Update review" : "Submit review"}</SubmitButton>
        <Button variant="ghost" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function ReviewPrompts({ items }: { items: Reviewable[] }) {
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.productId} className="min-w-0 py-4 first:pt-0 last:pb-0">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <p className="font-semibold break-anywhere text-espresso">
                {item.productSlug ? (
                  <Link href={`/product/${item.productSlug}`} className="underline-offset-4 hover:underline">
                    {item.productName}
                  </Link>
                ) : (
                  item.productName
                )}
              </p>
              {item.existing ? (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <RatingStars rating={item.existing.rating} size="sm" />
                  <StatusBadge kind="review" status={item.existing.status} size="sm" />
                </div>
              ) : (
                <p className="mt-0.5 text-sm text-cocoa">How was it? Your review helps other customers choose.</p>
              )}
            </div>
            {editing === item.productId ? null : (
              <Button size="sm" variant={item.existing ? "ghost" : "secondary"} className="min-h-11" onClick={() => setEditing(item.productId)}>
                {item.existing ? "Edit your review" : "Write a review"}
              </Button>
            )}
          </div>
          {item.existing && editing !== item.productId ? (
            <div className="mt-2 text-sm text-cocoa">
              {item.existing.title ? <p className="font-medium text-espresso break-anywhere">{item.existing.title}</p> : null}
              <p className="line-clamp-3 whitespace-pre-line break-words">{item.existing.body}</p>
              {item.existing.status === "rejected" ? <p className="mt-1 text-xs text-muted">Our team did not publish this review. You can edit it and send it again.</p> : null}
            </div>
          ) : null}
          {editing === item.productId ? <ReviewForm item={item} onDone={() => setEditing(null)} /> : null}
        </li>
      ))}
    </ul>
  );
}
