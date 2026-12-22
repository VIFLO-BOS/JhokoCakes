import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

/**
 * Shared by Input, Textarea, NativeSelect and the Radix select trigger so every control reads as one family.
 *
 * The fill and the height are read from two custom properties with the light values as their
 * fallbacks. Inside the dark customer scope (`data-theme="noir"`) the control sets them on itself:
 * a sunken fill and 48px. A `bg-*` or `h-*` class passed by the caller still replaces either one.
 * The `html:has(…)` form also reaches controls inside dialogs and sheets, which render in <body>.
 */
export const controlClasses = cn(
  "w-full min-w-0 rounded-control border border-line-strong bg-[color:var(--field-fill,var(--color-white))] text-base text-espresso",
  "transition-colors duration-150 ease-brand placeholder:text-muted",
  "not-disabled:hover:border-muted focus:border-espresso",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-danger aria-invalid:not-disabled:hover:border-danger aria-invalid:focus:border-danger",
  // Noir: the border is drawn over the panel behind the control, not over the control's own darker fill, so it keeps its 3:1.
  "[html:has([data-theme=noir])_&]:bg-clip-padding [html:has([data-theme=noir])_&]:[--field-fill:var(--color-noir-sunken)] [html:has([data-theme=noir])_&]:[--field-h:3rem]",
  // Noir: Chrome paints an autofilled control pale with dark text. An inset shadow covers that fill and the text colour is set back.
  "[html:has([data-theme=noir])_&]:autofill:shadow-[inset_0_0_0_100rem_var(--color-noir-sunken)] [html:has([data-theme=noir])_&]:autofill:[-webkit-text-fill-color:var(--color-fg)] [html:has([data-theme=noir])_&]:autofill:caret-fg",
);

/** The height every single-line control shares: 44px, 48px inside the noir scope. */
export const controlHeight = "h-[var(--field-h,2.75rem)]";

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, type = "text", ...props }, ref) {
  return <input ref={ref} type={type} className={cn(controlClasses, controlHeight, "px-3.5", className)} {...props} />;
});
