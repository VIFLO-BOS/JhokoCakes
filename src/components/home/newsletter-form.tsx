"use client";

import { Check } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { subscribe } from "@/modules/content/actions";
import { ArrowButton } from "@/components/brand/arrow-button";
import { cn } from "@/lib/utils";

/**
 * Email sign-up. Stacks on small screens; the field and button sit side by side from `xs`.
 * `band` is the storefront look: a white pill field with the dark button inside it.
 */
export function NewsletterForm({ source = "home", tone = "light" }: { source?: string; tone?: "light" | "dark" | "band" }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const dark = tone === "dark";
  const band = tone === "band";

  if (done) {
    return (
      <p role="status" className={cn("inline-flex items-center gap-2.5 rounded-full px-5 py-3 font-medium", dark ? "bg-ivory/10 text-ivory" : "bg-success-soft text-success")}>
        <Check className="size-4 shrink-0" aria-hidden />
        Thank you. Please check your inbox.
      </p>
    );
  }

  return (
    <form
      noValidate
      className="w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const result = await subscribe({ email, source });
          if (result.ok) setDone(true);
          else setError(result.fieldErrors?.email?.[0] ?? result.message);
        });
      }}
    >
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      <div className={cn("flex flex-col gap-2 xs:flex-row", band && "xs:gap-1 xs:rounded-full xs:border xs:border-line xs:bg-white xs:p-1.5")}>
        <input
          id={id}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(
            "min-h-[3.25rem] min-w-0 flex-1 rounded-full border px-5 text-base outline-offset-2 placeholder:text-muted",
            dark ? "border-ivory/25 bg-ivory/5 text-ivory placeholder:text-ivory/50" : band ? "border-line bg-white text-ink placeholder:text-ink-soft xs:min-h-12 xs:border-transparent" : "border-line-strong bg-white text-espresso",
            error && "border-danger",
          )}
        />
        {band ? (
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="min-h-12 shrink-0 rounded-full bg-deep px-7 text-xs font-semibold uppercase tracking-[0.14em] text-ivory transition-colors hover:bg-champagne hover:text-deep disabled:opacity-70"
          >
            {pending ? "Joining…" : "Subscribe"}
          </button>
        ) : (
          <ArrowButton type="submit" size="lg" tone={dark ? "light" : "dark"} disabled={pending} aria-busy={pending} className="xs:shrink-0">
            {pending ? "Joining…" : "Subscribe"}
          </ArrowButton>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className={cn("mt-2 px-2 text-sm", dark ? "text-champagne" : "text-danger")}>
          {error}
        </p>
      ) : null}
    </form>
  );
}
