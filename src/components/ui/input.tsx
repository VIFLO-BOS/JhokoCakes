import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

/** Shared by Input, Textarea, NativeSelect and the Radix select trigger so every control reads as one family. */
export const controlClasses = cn(
  "w-full min-w-0 rounded-control border border-line-strong bg-white text-base text-espresso",
  "transition-colors duration-150 ease-brand placeholder:text-muted",
  "not-disabled:hover:border-muted focus:border-espresso",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "aria-invalid:border-danger aria-invalid:not-disabled:hover:border-danger aria-invalid:focus:border-danger",
);

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, type = "text", ...props }, ref) {
  return <input ref={ref} type={type} className={cn(controlClasses, "h-11 px-3.5", className)} {...props} />;
});
