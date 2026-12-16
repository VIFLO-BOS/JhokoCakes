import "server-only";
import { addDays, dateKeyAt, instantOf } from "@/lib/dates";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { purgeAbandonedUploads } from "@/server/media";
import { drainOutbox } from "@/server/outbox/dispatch";
import { enqueueNow, staffEmailEvent } from "@/server/outbox/enqueue";
import { purgeRateLimitBuckets } from "@/server/rate-limit";
import { listLowStock } from "@/modules/catalog";
import { expireQuotations } from "@/modules/custom-orders/quotations";
import { sweepExpiredHolds } from "@/modules/inventory/stock-holds";
import { expireUnpaidOrders, isAwaitingPayment } from "@/modules/orders";
import { recheckPendingRefunds, reverifyStalePayments, runReconciliation } from "@/modules/payments";

/**
 * Scheduled work (ARCHITECTURE §22.2). Every job is safe to run at any time and any number of
 * times. Nothing depends on a job for correctness, only for promptness: the same work also
 * happens immediately after each request and whenever an order is viewed.
 */

export type JobReport = Record<string, number | string | boolean>;

/**
 * Runs every few minutes. Order matters: payments are re-checked BEFORE unpaid orders are
 * expired, so an order is never closed while its payment is in flight.
 */
export async function runFrequentJobs(): Promise<JobReport> {
  const report: JobReport = {};
  const step = async (name: string, work: () => Promise<number | string | boolean>) => {
    try {
      report[name] = await work();
    } catch (error) {
      report[name] = "error";
      logger.error("job.step_failed", { job: "frequent", step: name, error });
    }
  };
  await step("paymentsReverified", () => reverifyStalePayments());
  await step("ordersExpired", async () => (await expireUnpaidOrders()).length);
  await step("stockHoldsReleased", () => sweepExpiredHolds(isAwaitingPayment));
  await step("refundsSettled", () => recheckPendingRefunds());
  await step("outboxDone", async () => (await drainOutbox({ limit: 50 })).done);
  return report;
}

/** Runs once a day, in the small hours of business time. */
export async function runDailyJobs(now: Date = new Date()): Promise<JobReport> {
  const report: JobReport = {};
  const step = async (name: string, work: () => Promise<number | string | boolean>) => {
    try {
      report[name] = await work();
    } catch (error) {
      report[name] = "error";
      logger.error("job.step_failed", { job: "daily", step: name, error });
    }
  };

  // Yesterday in business time, as an exact UTC range.
  const today = dateKeyAt(now);
  const from = instantOf(addDays(today, -1), 0);
  const to = instantOf(today, 0);

  await step("reconciliationIssues", async () => (await runReconciliation(from, to)).issues);
  await step("quotationsExpired", () => expireQuotations(now));
  await step("uploadsPurged", () => purgeAbandonedUploads());
  await step("rateLimitBucketsPurged", () => purgeRateLimitBuckets());
  await step("outboxPruned", async () => {
    // Completed events are kept for a month for troubleshooting, then removed.
    const result = await prisma.outboxEvent.deleteMany({ where: { status: "DONE", processedAt: { lt: new Date(now.getTime() - 30 * 86_400_000) } } });
    return result.count;
  });
  await step("lowStockItems", async () => {
    const rows = await listLowStock(30);
    if (rows.length === 0) return 0;
    await enqueueNow([
      staffEmailEvent(
        "staff-low-stock",
        { items: rows.map((row) => ({ name: `${row.productName} — ${row.variantLabel}`, detail: row.stock === 0 ? "Sold out" : `${row.stock} left (alert at ${row.threshold})` })), adminUrl: `${env.NEXT_PUBLIC_SITE_URL}/admin/inventory?stock=low` },
        { aggregateType: "job", aggregateId: "low-stock", dedupeKey: `staff.low_stock:${today}`, setting: "lowStockDigest" },
      ),
    ]);
    return rows.length;
  });
  await step("outboxDone", async () => (await drainOutbox({ limit: 50 })).done);
  return report;
}
