import { forwardRef, type TextareaHTMLAttributes } from "react";
import { controlClasses } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

/** Starts at 6rem and grows with its content where the browser supports `field-sizing`. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(controlClasses, "field-sizing-content block max-h-96 min-h-24 resize-y px-3.5 py-2.5 leading-normal", className)}
      {...props}
    />
  );
});
