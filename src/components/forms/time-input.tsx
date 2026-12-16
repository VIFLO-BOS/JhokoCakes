"use client";

import { forwardRef } from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { fromTimeInputValue, toTimeInputValue } from "@/components/forms/time-input-value";

export interface TimeInputProps extends Omit<InputProps, "type" | "value" | "onChange" | "id"> {
  /** Minutes from midnight, business time. */
  value: number;
  onChange: (minutes: number) => void;
  id: string;
  /**
   * The end of a period (a closing time, the end of a delivery window): 00:00 then means the
   * midnight that ends the day (1440 minutes), so hours and windows can run until midnight.
   */
  endOfDay?: boolean;
}

/**
 * A time of day held as minutes from midnight. Clearing the input leaves the last valid time in place.
 * Pass `ref={field.ref}` so React Hook Form can focus it when its value is refused.
 */
export const TimeInput = forwardRef<HTMLInputElement, TimeInputProps>(function TimeInput({ value, onChange, id, endOfDay = false, ...props }, ref) {
  return (
    <Input
      ref={ref}
      id={id}
      type="time"
      value={toTimeInputValue(value, endOfDay)}
      onChange={(event) => {
        const minutes = fromTimeInputValue(event.target.value, endOfDay);
        if (minutes !== null) onChange(minutes);
      }}
      {...props}
    />
  );
});
