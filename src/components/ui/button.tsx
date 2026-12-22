import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/**
 * Labels wrap below 320px so a long label can never push a 250px screen sideways; from 320px up they
 * stay on one line. Heights are minimums for the same reason: a wrapped label grows the pill.
 *
 * Classes that start with `[html:has([data-theme=noir])_&]:` apply only on a page that has the dark
 * customer scope, including inside dialogs and sheets (they render in <body>). Admin never matches.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex max-w-full min-w-0 shrink-0 items-center justify-center gap-2 rounded-full border border-transparent",
    "text-center text-[length:var(--btn-fs,0.9375rem)] leading-tight font-semibold whitespace-normal select-none 2xs:whitespace-nowrap",
    // Noir: the weight of the storefront's pill buttons.
    "[html:has([data-theme=noir])_&]:font-medium",
    "transition duration-200 ease-brand not-disabled:active:scale-[0.98]",
    "disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.125rem]",
  ],
  {
    variants: {
      variant: {
        // The three custom properties are set in globals.css: a flat dark pill on light pages, gold metal with dark ink in the noir scope.
        primary: "bg-deep bg-(image:--fill-primary) shadow-(--bevel-primary) text-(color:--on-primary) not-disabled:hover:bg-espresso not-disabled:hover:brightness-(--hover-primary)",
        // Secondary and soft read their colours from custom properties whose fallbacks are the light values. Inside the noir scope
        // the button sets them on itself: secondary becomes the storefront's outline pill (gold edge on a faint fill), soft its ghost pill
        // (hairline edge that turns gold on hover). A colour class from the caller still replaces any of them.
        secondary: [
          "border-[color:var(--btn-edge,var(--color-espresso))] bg-[color:var(--btn-fill,transparent)] text-[color:var(--btn-ink,var(--color-espresso))]",
          "not-disabled:hover:bg-[color:var(--btn-fill-on,var(--color-espresso))] not-disabled:hover:text-[color:var(--btn-ink-on,var(--color-ivory))]",
          "[html:has([data-theme=noir])_&]:[--btn-edge:var(--color-gold-shade)] [html:has([data-theme=noir])_&]:[--btn-fill:rgb(255_255_255/0.05)] [html:has([data-theme=noir])_&]:[--btn-ink:var(--color-fg-80)]",
          "[html:has([data-theme=noir])_&]:[--btn-fill-on:rgb(255_255_255/0.09)] [html:has([data-theme=noir])_&]:[--btn-ink-on:var(--color-fg)]",
        ],
        soft: [
          "border-[color:var(--btn-edge,transparent)] bg-[color:var(--btn-fill,var(--color-blush))] text-[color:var(--btn-ink,var(--color-espresso))]",
          "not-disabled:hover:border-[color:var(--btn-edge-on,var(--color-blush))] not-disabled:hover:bg-[color:var(--btn-fill-on,var(--color-blush-soft))]",
          "[html:has([data-theme=noir])_&]:[--btn-edge:var(--color-hair-16)] [html:has([data-theme=noir])_&]:[--btn-fill:rgb(255_255_255/0.05)] [html:has([data-theme=noir])_&]:[--btn-ink:var(--color-fg-80)]",
          "[html:has([data-theme=noir])_&]:[--btn-edge-on:var(--color-gold-shade)] [html:has([data-theme=noir])_&]:[--btn-fill-on:rgb(255_255_255/0.05)]",
        ],
        ghost: "bg-transparent text-espresso not-disabled:hover:bg-ivory-deep",
        destructive: "border-danger bg-transparent text-danger not-disabled:hover:bg-danger not-disabled:hover:text-white",
        link: "rounded-sm text-espresso underline decoration-line-strong underline-offset-4 not-disabled:hover:decoration-espresso",
      },
      size: {
        sm: "min-h-9 px-4 py-1.5 text-sm",
        // Noir: 48px tall with 16px text, the same as the storefront's pill buttons and the form controls beside them.
        md: "min-h-[var(--btn-h,2.75rem)] px-5 py-2 [html:has([data-theme=noir])_&]:[--btn-h:3rem] [html:has([data-theme=noir])_&]:[--btn-fs:1rem]",
        lg: "min-h-13 px-7 py-3 [html:has([data-theme=noir])_&]:[--btn-fs:1rem]",
        icon: "size-11 p-0",
        "icon-sm": "size-9 p-0",
      },
      fullWidth: {
        true: "w-full",
        false: "",
      },
    },
    compoundVariants: [
      { variant: "link", size: ["sm", "md", "lg"], class: "min-h-0 px-0 py-0 whitespace-normal not-disabled:active:scale-100" },
    ],
    defaultVariants: { variant: "primary", size: "md", fullWidth: false },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Render the single child element (a `Link`, for example) with the button's styles. */
  asChild?: boolean;
  /** Shows a spinner in place of the label without changing the width, and disables the button. */
  loading?: boolean;
  fullWidth?: boolean;
}

/**
 * `type` defaults to "button" so a button inside a form never submits it by accident;
 * use `SubmitButton` (or pass `type="submit"`) for the submitting one.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, loading = false, fullWidth = false, disabled, type, children, ...props },
  ref,
) {
  const classes = cn(buttonVariants({ variant, size, fullWidth }), className);

  if (asChild) {
    return (
      <Slot ref={ref} className={classes} aria-busy={loading || undefined} aria-disabled={disabled || loading || undefined} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button ref={ref} type={type ?? "button"} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner className="size-[1.125rem]" />
        </span>
      ) : null}
      <span className={cn("contents", loading && "invisible")}>{children}</span>
    </button>
  );
});
