"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

export interface SubmitButtonProps extends Omit<ButtonProps, "type" | "loading" | "asChild"> {
  /** True while the submission is in flight. When left out, the button follows the enclosing `<form action>`. */
  pending?: boolean;
}

/** The submitting button of a form: shows a spinner and cannot be pressed again while the submission runs. */
export function SubmitButton({ pending, ...props }: SubmitButtonProps) {
  const status = useFormStatus();
  return <Button type="submit" loading={pending ?? status.pending} {...props} />;
}
