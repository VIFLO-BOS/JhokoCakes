import "server-only";
import { dateKeyToDbDate, dbDateToDateKey, isDateKey, type DateKey } from "@/lib/dates";
import { prisma } from "@/server/db/prisma";
import type { FulfilmentMethodValue } from "@/modules/scheduling/types";

/** Read-only queries for the owner's delivery set-up screens (/admin/settings). */

/** Orders that still need fulfilling: a closure on their date does not cancel them. */
const STILL_TO_FULFIL = ["PENDING_PAYMENT", "CONFIRMED", "IN_PRODUCTION", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"] as const;

export type BookedOnDate = { total: number; delivery: number; pickup: number };

/**
 * Orders already booked for each of the given dates that have not been completed, cancelled or
 * expired. Used to warn the owner when a closure falls on a day customers are expecting a cake.
 */
export async function countOrdersOnDates(dates: readonly DateKey[]): Promise<Record<DateKey, BookedOnDate>> {
  const valid = [...new Set(dates.filter(isDateKey))].slice(0, 400);
  if (valid.length === 0) return {};
  const rows = await prisma.order.groupBy({
    by: ["scheduledDate", "fulfilmentMethod"],
    where: { scheduledDate: { in: valid.map(dateKeyToDbDate) }, status: { in: [...STILL_TO_FULFIL] } },
    _count: { _all: true },
  });
  const result: Record<DateKey, BookedOnDate> = {};
  for (const row of rows) {
    const key = dbDateToDateKey(row.scheduledDate);
    const entry = (result[key] ??= { total: 0, delivery: 0, pickup: 0 });
    const count = row._count._all;
    entry.total += count;
    if ((row.fulfilmentMethod as FulfilmentMethodValue) === "DELIVERY") entry.delivery += count;
    else entry.pickup += count;
  }
  return result;
}
