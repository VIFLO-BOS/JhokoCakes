"use client";

import {
  useForm,
  type FieldPath,
  type FieldValues,
  type FormState,
  type UseFormProps,
  type UseFormReturn,
  type UseFormSetError,
} from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import type { ActionFail } from "@/lib/result";
import { zodResolver, type FormSchema } from "@/lib/zod-resolver";

/**
 * `useForm` validated by a Zod schema. Field names and default values follow the schema's input type;
 * the values handed to `handleSubmit` are its parsed output. Fields validate once they have been touched.
 */
export function useZodForm<S extends FormSchema>(
  schema: S,
  options: Omit<UseFormProps<z.input<S>, unknown, z.output<S>>, "resolver"> = {},
): UseFormReturn<z.input<S>, unknown, z.output<S>> {
  return useForm<z.input<S>, unknown, z.output<S>>({ mode: "onTouched", ...options, resolver: zodResolver(schema) });
}

/**
 * Puts a failed action's errors onto the form.
 *
 * Each `fieldErrors` key is a dot path (`"variants.0.price"`) and lands on that field; the first one is
 * focused. `_form` lands on the form's root error. A failure that names no field at all puts its
 * `message` on the root, so `FormRootError` always has something to show.
 */
export function applyActionErrors<TValues extends FieldValues>(form: { setError: UseFormSetError<TValues> }, result: ActionFail): void {
  const entries = Object.entries(result.fieldErrors ?? {});
  let focused = false;
  let applied = false;

  for (const [path, messages] of entries) {
    const message = messages[0];
    if (!message) continue;
    applied = true;
    if (path === "_form" || path === "") {
      form.setError("root", { type: "server", message });
      continue;
    }
    form.setError(path as FieldPath<TValues>, { type: "server", message }, { shouldFocus: !focused });
    focused = true;
  }

  if (!applied) form.setError("root", { type: "server", message: result.message });
}

export interface FormRootErrorProps<TValues extends FieldValues> {
  form: { formState: FormState<TValues> };
  className?: string;
}

/** The form-level error (from a schema-wide rule or from the server), announced when it appears. */
export function FormRootError<TValues extends FieldValues>({ form, className }: FormRootErrorProps<TValues>) {
  const message = form.formState.errors.root?.message;
  if (!message) return null;
  return (
    <Alert tone="danger" role="alert" className={className}>
      {message}
    </Alert>
  );
}
