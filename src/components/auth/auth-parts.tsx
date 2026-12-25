import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** A text link on the sign-in pages: quiet until pointed at, underlined so it reads as a link inside a sentence, 44px tall to tap. */
export function AuthLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        "inline-flex min-h-11 items-center text-fg-60 underline decoration-hair-35 underline-offset-4 transition-colors duration-200 hover:text-gold-bright hover:decoration-gold-bright",
        className,
      )}
      {...props}
    />
  );
}

/** The links under a form, set apart by a hairline. */
export function AuthFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-5 -mb-2 flex min-w-0 flex-wrap justify-between gap-x-4 border-t border-hair-10 pt-2 text-fg-60", className)}>{children}</div>;
}

const VARIANT = { gold: "btn-gold", outline: "btn-outline", ghost: "btn-ghost" } as const;

export interface AuthButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> {
  /** The label. Plain text only: it is written twice for the hover roll. */
  children: string;
  /** `gold` is the screen's one main action. */
  variant?: keyof typeof VARIANT;
  /** Shows a spinner in place of the label without changing the width, and disables the button. */
  loading?: boolean;
  /** Full width at every size. Off: full width below 480px only. */
  full?: boolean;
  className?: string;
}

/**
 * The storefront's pill button (the `btn` classes and the label roll of `PillButton`) with the
 * one thing a form's button needs on top: a spinner while the request is on its way.
 * `type` defaults to "button"; the submitting one passes `type="submit"`.
 */
export function AuthButton({ children, variant = "gold", loading = false, full = true, disabled, type = "button", className, ...props }: AuthButtonProps) {
  return (
    <button
      type={type}
      className={cn("btn relative px-4 py-2.5 2xs:px-8", VARIANT[variant], full ? "w-full" : "w-full xs:w-auto", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner className="size-[1.125rem]" />
        </span>
      ) : null}
      <span className={cn("label-roll", loading && "invisible")}>
        <span>{children}</span>
        <span aria-hidden="true">{children}</span>
      </span>
    </button>
  );
}
