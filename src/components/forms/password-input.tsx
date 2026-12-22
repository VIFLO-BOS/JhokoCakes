"use client";

import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useState } from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PasswordInputProps = Omit<InputProps, "type">;

/**
 * A password input with a show/hide toggle. In a form, spread `form.register("password")` on it inside a
 * `Field`, or render it from a `ControlledField`.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput({ className, disabled, ...props }, ref) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative w-full min-w-0">
      <Input
        ref={ref}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        disabled={disabled}
        className={cn("pr-12", className)}
        {...props}
      />
      <button
        type="button"
        aria-label="Show password"
        aria-pressed={visible}
        disabled={disabled}
        onClick={() => setVisible((current) => !current)}
        // inset-y-0 with my-auto keeps the 44px button centred when the field is 48px tall (noir).
        className="absolute inset-y-0 right-0 my-auto inline-flex size-11 items-center justify-center rounded-control text-cocoa transition-colors duration-150 ease-brand not-disabled:hover:text-espresso disabled:opacity-50"
      >
        {visible ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
      </button>
    </div>
  );
});
