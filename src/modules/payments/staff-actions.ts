"use server";

import { addDays, dateKeyAt, formatDateKey, instantOf, isDateKey } from "@/lib/dates";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { runReconciliation } from "@/modules/payments";
import { reconciliationRangeSchema } from "@/components/admin/payments/schemas";

/**
 * Reconciliation over a range of Lagos days (ARCHITECTURE §10.10), up to MAX_RECONCILIATION_DAYS.
 * `runReconciliationAction` in `admin-actions.ts` covers a single day only.
 */
export const runReconciliationRangeAction = action(
  { name: "payments.runReconciliationRange", access: "reconciliation:resolve", input: reconciliationRangeSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    if (!isDateKey(input.from)) throw errors.invalid("Choose a valid first day.", { from: ["Choose a valid date."] });
    if (!isDateKey(input.to)) throw errors.invalid("Choose a valid last day.", { to: ["Choose a valid date."] });
    const today = dateKeyAt(new Date());
    if (input.to > today) throw errors.invalid("Reconciliation cannot look at days that have not happened yet.", { to: ["Choose today or an earlier day."] });

    const result = await runReconciliation(instantOf(input.from, 0), instantOf(addDays(input.to, 1), 0));
    const period = input.from === input.to ? formatDateKey(input.from, "medium") : `${formatDateKey(input.from, "medium")} to ${formatDateKey(input.to, "medium")}`;
    await audit({
      actor: user,
      action: "reconciliation.run",
      entityType: "reconciliation_run",
      entityId: result.runId,
      summary: `Ran reconciliation for ${period}: ${result.ok ? `${result.issues} new difference${result.issues === 1 ? "" : "s"}` : "the run failed"}.`,
      changes: { from: input.from, to: input.to, ok: result.ok, issues: result.issues },
      ip,
    });
    return result;
  },
);
