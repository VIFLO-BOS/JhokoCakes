"use client";

import { Input, type InputProps } from "@/components/ui/input";
import { minutesToTimeInput, parseTimeOfDay } from "@/lib/dates";

/** A time input cannot show 24:00, so the end of the day is shown as its last minute. */
const LAST_MINUTE = 23 * 60 + 59;

export interface TimeInputProps extends Omit<InputProps, "type" | "value" | "onChange" | "id"> {
  /** Minutes from midnight, business time. */
  value: number;
  onChange: (minutes: number) => void;
  id: string;
}

/** A time of day held as minutes from midnight. Clearing the input leaves the last valid time in place. */
export function TimeInput({ value, onChange, id, ...props }: TimeInputProps) {
  return (
    <Input
      id={id}
      type="time"
      value={minutesToTimeInput(Math.min(Math.max(value, 0), LAST_MINUTE))}
      onChange={(event) => {
        const minutes = parseTimeOfDay(event.target.value);
        if (minutes !== null) onChange(minutes);
      }}
      {...props}
    />
  );
}
