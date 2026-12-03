import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/**
 * Labels wrap below 320px so a long label can never push a 250px screen sideways; from 320px up they
 * stay on one line. Heights are minimums for the same reason: a wrapped label grows the pill.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex max-w-full min-w-0 shrink-0 items-center justify-center gap-2 rounded-full border border-transparent",
    "text-center text-[0.9375rem] leading-tight font-semibold whitespace-normal select-none 2xs:whitespace-nowrap",
    "transition duration-200 ease-brand not-disabled:active:scale-[0.98]",
    "disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[1.125rem]",
  ],
  {
    variants: {
      variant: {
        primary: "bg-deep text-ivory not-disabled:hover:bg-espresso",
        secondary: "border-espresso bg-transparent text-espresso not-disabled:hover:bg-espresso not-disabled:hover:text-ivory",
        soft: "bg-blush text-espresso not-disabled:hover:border-blush not-disabled:hover:bg-blush-soft",
        ghost: "bg-transparent text-espresso not-disabled:hover:bg-ivory-deep",
        destructive: "border-danger bg-transparent text-danger not-disabled:hover:bg-danger not-disabled:hover:text-white",
        link: "rounded-sm text-espresso underline decoration-line-strong underline-offset-4 not-disabled:hover:decoration-espresso",
      },
      size: {
        sm: "min-h-9 px-4 py-1.5 text-sm",
        md: "min-h-11 px-5 py-2",
        lg: "min-h-13 px-7 py-3",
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
