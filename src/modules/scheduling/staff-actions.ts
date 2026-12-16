"use server";

import { z } from "zod";
import { addDays, compareDateKeys, dateKeyAt, daysBetween, formatDateKey, isDateKey } from "@/lib/dates";
import { errors } from "@/lib/result";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { deleteClosure, listClosures, saveClosure } from "@/modules/scheduling";
import { closureSchema } from "@/modules/scheduling/types";

/**
 * Closures over several days, for the owner's delivery set-up screen. The module stores one closure
 * per date; these actions add or remove a run of them in one step. Both need `delivery:configure`.
 */

const configure = { access: "delivery:configure", rateLimit: RATE_LIMITS.staffWrite } as const;
const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Unknown item");

/** The longest run of days one request may close. Mirrored by the form in components/admin/settings/schemas.ts. */
const MAX_CLOSURE_RANGE_DAYS = 62;

const rangeInput = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the first day."),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the last day."),
  reason: closureSchema.shape.reason,
  appliesTo: closureSchema.shape.appliesTo,
});

export const saveClosureRangeAction = action({ name: "delivery.closure.saveRange", ...configure, input: rangeInput }, async ({ input, user, ip }) => {
  if (!isDateKey(input.from)) throw errors.invalid("Choose a valid first day.", { from: ["Choose a valid date."] });
  if (!isDateKey(input.to)) throw errors.invalid("Choose a valid last day.", { to: ["Choose a valid date."] });
  if (compareDateKeys(input.from, dateKeyAt(new Date())) < 0) throw errors.invalid("The closure cannot start in the past.", { from: ["Choose today or a later date."] });
  if (compareDateKeys(input.to, input.from) < 0) throw errors.invalid("The last day must be on or after the first day.", { to: ["Choose a date on or after the first day."] });
  const days = daysBetween(input.from, input.to) + 1;
  if (days > MAX_CLOSURE_RANGE_DAYS) throw errors.invalid(`Close at most ${MAX_CLOSURE_RANGE_DAYS} days at a time.`, { to: [`Choose a last day within ${MAX_CLOSURE_RANGE_DAYS} days of the first.`] });

  const ids: string[] = [];
  for (let date = input.from; compareDateKeys(date, input.to) <= 0; date = addDays(date, 1)) {
    const closure = await saveClosure({ date, reason: input.reason, appliesTo: input.appliesTo });
    ids.push(closure.id);
  }
  const what = input.appliesTo === "ALL" ? "the shop" : input.appliesTo === "DELIVERY" ? "delivery" : "pickup";
  await audit({
    actor: user,
    action: "closure.save_range",
    entityType: "closure",
    entityId: ids[0] ?? null,
    summary: `Closed ${what} from ${formatDateKey(input.from, "medium")} to ${formatDateKey(input.to, "medium")} (${days} days)`,
    changes: { from: input.from, to: input.to, reason: input.reason, appliesTo: input.appliesTo, ids },
    ip,
  });
  return { count: ids.length };
});

export const deleteClosuresAction = action(
  { name: "delivery.closure.deleteMany", ...configure, input: z.object({ ids: z.array(objectId).min(1).max(400) }) },
  async ({ input, user, ip }) => {
    const existing = await listClosures();
    const targets = existing.filter((closure) => input.ids.includes(closure.id));
    if (targets.length === 0) throw errors.notFound("Those closures");
    for (const closure of targets) await deleteClosure(closure.id);
    const first = targets[0]!;
    const last = targets[targets.length - 1]!;
    await audit({
      actor: user,
      action: "closure.delete_many",
      entityType: "closure",
      entityId: first.id,
      summary: targets.length === 1 ? `Removed the closure on ${formatDateKey(first.date, "medium")}` : `Removed ${targets.length} closed days from ${formatDateKey(first.date, "medium")} to ${formatDateKey(last.date, "medium")}`,
      changes: { dates: targets.map((closure) => closure.date) },
      ip,
    });
    return { count: targets.length };
  },
);
