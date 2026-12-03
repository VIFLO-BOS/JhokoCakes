import { set, type FieldError, type FieldErrors, type FieldValues, type Resolver } from "react-hook-form";
import type { z } from "zod";

/** A schema whose input is an object: the only shape a form can hold. */
export type FormSchema = z.ZodType<unknown, FieldValues>;

type Issue = z.core.$ZodIssue;

/**
 * Turns Zod issues into React Hook Form's nested error object.
 *
 * - `["variants", 0, "price"]` becomes `errors.variants[0].price`.
 * - An issue with an empty path (a schema-level refinement) becomes `errors.root`.
 * - Only the first message for a path is kept.
 * - Parents are written before their children, so an error on an array or object itself stays readable
 *   at `errors.<path>.message` next to the errors of its items.
 */
function toFieldErrors(issues: readonly Issue[]): FieldErrors {
  const errors: FieldErrors = {};
  const seen = new Set<string>();
  const ordered = [...issues].sort((a, b) => a.path.length - b.path.length);

  for (const issue of ordered) {
    const path = issue.path.length === 0 ? "root" : issue.path.map(String).join(".");
    if (seen.has(path)) continue;
    seen.add(path);
    const error: FieldError = { type: issue.code ?? "custom", message: issue.message };
    set(errors, path, error);
  }
  return errors;
}

/** React Hook Form resolver for a Zod schema. Values passed to `handleSubmit` are the schema's parsed output. */
export function zodResolver<S extends FormSchema>(schema: S): Resolver<z.input<S>, unknown, z.output<S>> {
  return (values) => {
    const parsed = schema.safeParse(values);
    if (parsed.success) return { values: parsed.data, errors: {} };
    return { values: {}, errors: toFieldErrors(parsed.error.issues) as FieldErrors<z.input<S>> };
  };
}
