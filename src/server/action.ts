import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { AppError, fail, ok, type ActionResult, type FieldErrors } from "@/lib/result";
import { getCurrentUser, getCurrentUserFresh, mustEnrolTwoFactor, type SessionUser } from "@/server/auth/session";
import { can, isStaffRole, type Permission } from "@/server/auth/permissions";
import { logger } from "@/server/logger";
import { rateLimit, type RateLimitRule } from "@/server/rate-limit";
import { clientIp } from "@/server/request";

/**
 * Every Server Action is created with `action(...)` (ARCHITECTURE §5.1). In order, it:
 *   1. applies the rate limit,
 *   2. loads the session,
 *   3. checks the permission,
 *   4. validates the input with Zod,
 *   5. runs the handler,
 *   6. turns any error into a typed result.
 * An action therefore cannot skip authorisation by forgetting it.
 *
 *   export const addAddress = action(
 *     { name: "account.addAddress", access: "user", input: addressInputSchema },
 *     async ({ input, user }) => saveAddress(user.id, input),
 *   );
 */

type Access = "public" | "user" | Permission;

type Options<S extends z.ZodType | undefined, A extends Access> = {
  /** Dotted name used in logs and as the rate-limit scope, e.g. "cart.add". */
  name: string;
  /** "public": anyone. "user": any signed-in account. A permission name: staff with that permission. */
  access: A;
  input?: S;
  rateLimit?: RateLimitRule;
};

type Context<S extends z.ZodType | undefined, A extends Access> = {
  input: S extends z.ZodType ? z.output<S> : undefined;
  user: A extends "public" ? SessionUser | null : SessionUser;
  ip: string;
};

type RawInput<S extends z.ZodType | undefined> = S extends z.ZodType ? z.input<S> : void;

export function zodFieldErrors(error: z.ZodError): FieldErrors {
  const output: FieldErrors = {};
  for (const issue of error.issues) {
    const path = issue.path.length ? issue.path.join(".") : "_form";
    (output[path] ??= []).push(issue.message);
  }
  return output;
}

export function action<S extends z.ZodType | undefined = undefined, A extends Access = Access, R = unknown>(
  options: Options<S, A>,
  handler: (context: Context<S, A>) => Promise<R>,
): (raw: RawInput<S>) => Promise<ActionResult<R>> {
  return async (raw) => {
    const startedAt = Date.now();
    try {
      const ip = await clientIp();
      const isStaffAction = options.access !== "public" && options.access !== "user";

      // Staff checks always read the database so a role change or ban applies immediately.
      const user = isStaffAction ? await getCurrentUserFresh() : await getCurrentUser();

      if (options.rateLimit) {
        const subject = user ? `u:${user.id}` : `ip:${ip}`;
        const limit = await rateLimit(options.name, subject, options.rateLimit);
        if (!limit.allowed) {
          return fail("rate_limited", "Too many attempts. Please wait a moment and try again.", {
            details: { retryAfterSeconds: limit.retryAfterSeconds },
          });
        }
      }

      if (options.access !== "public" && !user) {
        return fail("unauthorised", "Please sign in to continue.");
      }
      if (isStaffAction) {
        const staff = user as SessionUser;
        if (!isStaffRole(staff.role) || !can(staff, options.access as Permission)) {
          logger.warn("action.forbidden", { action: options.name, userId: staff.id, role: staff.role });
          return fail("forbidden", "You do not have permission to do that.");
        }
        if (mustEnrolTwoFactor(staff)) {
          return fail("two_factor_required", "Set up two-step verification before using the dashboard.");
        }
      }

      let input: unknown = undefined;
      if (options.input) {
        const parsed = options.input.safeParse(raw);
        if (!parsed.success) {
          return fail("validation", "Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
        }
        input = parsed.data;
      }

      const data = await handler({ input, user, ip } as Context<S, A>);
      return ok(data) as ActionResult<R>;
    } catch (error) {
      // redirect() and notFound() work by throwing; let them through.
      unstable_rethrow(error);
      if (error instanceof AppError) {
        return fail(error.code, error.message, { fieldErrors: error.fieldErrors, details: error.details });
      }
      logger.error("action.failed", { action: options.name, error, ms: Date.now() - startedAt });
      return fail("server_error", "Something went wrong on our side. Please try again.");
    }
  };
}
