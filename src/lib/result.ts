/**
 * The shape every Server Action returns. The UI never has to catch: it checks `ok`.
 */

export type FieldErrors = Record<string, string[]>;

export type ActionOk<T> = { ok: true; data: T };
export type ActionFail = {
  ok: false;
  /** Machine-readable reason, e.g. "validation", "unauthorised", "rate_limited", "out_of_stock". */
  code: string;
  /** A sentence safe to show to the person. */
  message: string;
  fieldErrors?: FieldErrors;
  /** Extra structured detail for the UI (never secrets). */
  details?: Record<string, unknown>;
};
export type ActionResult<T = void> = ActionOk<T> | ActionFail;

export function ok<T>(data: T): ActionOk<T>;
export function ok(): ActionOk<void>;
export function ok<T>(data?: T): ActionOk<T | void> {
  return { ok: true, data: data as T };
}

export function fail(code: string, message: string, extra: Pick<ActionFail, "fieldErrors" | "details"> = {}): ActionFail {
  return { ok: false, code, message, ...extra };
}

/**
 * An error a module throws on purpose, with a message that is safe to show.
 * The action wrapper turns it into an ActionFail; anything else becomes a generic failure.
 */
export class AppError extends Error {
  readonly code: string;
  readonly fieldErrors?: FieldErrors;
  readonly details?: Record<string, unknown>;
  readonly status: number;

  constructor(code: string, message: string, options: { fieldErrors?: FieldErrors; details?: Record<string, unknown>; status?: number } = {}) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.fieldErrors = options.fieldErrors;
    this.details = options.details;
    this.status = options.status ?? 400;
  }
}

export const errors = {
  notFound: (what = "That item") => new AppError("not_found", `${what} could not be found.`, { status: 404 }),
  unauthorised: () => new AppError("unauthorised", "Please sign in to continue.", { status: 401 }),
  forbidden: () => new AppError("forbidden", "You do not have permission to do that.", { status: 403 }),
  conflict: (message: string) => new AppError("conflict", message, { status: 409 }),
  invalid: (message: string, fieldErrors?: FieldErrors) => new AppError("validation", message, { fieldErrors, status: 422 }),
  rateLimited: (retryAfterSeconds: number) =>
    new AppError("rate_limited", "Too many attempts. Please wait a moment and try again.", { status: 429, details: { retryAfterSeconds } }),
  unavailable: (message: string) => new AppError("unavailable", message, { status: 503 }),
};
