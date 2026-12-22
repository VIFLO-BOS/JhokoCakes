import { ChevronDown } from "lucide-react";
import { forwardRef, type SelectHTMLAttributes } from "react";
import { controlClasses, controlHeight } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface NativeSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Classes for the wrapper, which is what takes part in the surrounding layout. `className` styles the select itself. */
  wrapperClassName?: string;
}

/** A styled native `<select>`: the platform picker on phones, and the compact choice for dense admin forms. */
export const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(function NativeSelect(
  { className, wrapperClassName, children, ...props },
  ref,
) {
  return (
    <div className={cn("relative w-full min-w-0", wrapperClassName)}>
      <select ref={ref} className={cn(controlClasses, controlHeight, "appearance-none truncate pr-10 pl-3.5", className)} {...props}>
        {children}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-cocoa" />
    </div>
  );
});
