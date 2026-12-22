"use client";

import { Check } from "lucide-react";
import { useId, useState, useTransition, type FormEvent } from "react";
import { subscribe } from "@/modules/content/actions";
import { PillButton } from "@/components/noir/pill-button";
import { cn } from "@/lib/utils";

/**
 * Email sign-up for the dark footer: a sunken pill field with the gold button inside its right end.
 * It uses only the fixed noir colours, so it looks the same inside and outside the noir scope,
 * and it goes by its own width (not the screen's), because the footer column it sits in is
 * narrower on a small laptop than on a large phone. `tone` is kept for existing callers; "noir"
 * is the only look.
 */
export function NewsletterForm({ source = "footer" }: { source?: string; tone?: "noir" }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await subscribe({ email, source });
      if (result.ok) setDone(true);
      else setError(result.fieldErrors?.email?.[0] ?? result.message);
    });
  }

  if (done) {
    return (
      <p role="status" className="inline-flex min-h-12 max-w-full items-center gap-2.5 rounded-full border border-hair-10 bg-noir-tile px-5 py-2.5 text-fg">
        <Check className="size-4 shrink-0 text-gold-bright" aria-hidden />
        Thank you. You are subscribed.
      </p>
    );
  }

  return (
    <form noValidate className="@container w-full" onSubmit={onSubmit}>
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      {/* In a form narrower than 352px the field and the button are two pills, one above the
          other. From there the wrapper becomes the pill and takes the border, the fill and the focus ring. */}
      <div
        className={cn(
          "flex flex-col gap-2 @[22rem]:flex-row @[22rem]:items-center @[22rem]:gap-1 @[22rem]:rounded-full @[22rem]:border @[22rem]:bg-noir-sunken @[22rem]:p-[3px]",
          "@[22rem]:has-[input:focus-visible]:outline-2 @[22rem]:has-[input:focus-visible]:outline-offset-2 @[22rem]:has-[input:focus-visible]:outline-gold-bright",
          error ? "@[22rem]:border-[#f28b82]" : "@[22rem]:border-hair-35",
        )}
      >
        <input
          id={id}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "min-h-12 w-full min-w-0 flex-1 rounded-full border bg-noir-sunken px-5 text-base text-fg placeholder:text-fg-45",
            "focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright",
            "@[22rem]:w-auto @[22rem]:border-transparent @[22rem]:bg-transparent @[22rem]:focus-visible:outline-none",
            // Chrome paints saved addresses on a pale fill: keep the field dark.
            "autofill:shadow-[inset_0_0_0_100px_#060402] autofill:[-webkit-text-fill-color:#f8f5f2]",
            error ? "border-[#f28b82]" : "border-hair-35",
          )}
        />
        <PillButton type="submit" full={false} disabled={pending} aria-busy={pending} className="w-full @[22rem]:w-auto @[22rem]:shrink-0">
          Subscribe
        </PillButton>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-2 px-1 text-sm text-[#f28b82]">
          {error}
        </p>
      ) : null}
    </form>
  );
}
