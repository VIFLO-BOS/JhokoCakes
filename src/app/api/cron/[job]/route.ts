import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { runDailyJobs, runFrequentJobs } from "@/server/jobs";
import { logger } from "@/server/logger";
import { safeEqual } from "@/server/request";

/**
 * Scheduled jobs, called by Vercel Cron (see vercel.json) with the shared secret in the
 * Authorization header. Jobs are safe to repeat, so a retried or duplicated call does no harm.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request, context: { params: Promise<{ job: string }> }) {
  const header = request.headers.get("authorization") ?? "";
  if (!safeEqual(header, `Bearer ${env.CRON_SECRET}`)) return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  const { job } = await context.params;
  const startedAt = Date.now();
  try {
    const report = job === "frequent" ? await runFrequentJobs() : job === "daily" ? await runDailyJobs() : null;
    if (!report) return NextResponse.json({ error: "unknown job" }, { status: 404 });
    logger.info("job.completed", { job, ms: Date.now() - startedAt, ...report });
    return NextResponse.json({ ok: true, job, ms: Date.now() - startedAt, report });
  } catch (error) {
    logger.error("job.failed", { job, error });
    return NextResponse.json({ ok: false, job }, { status: 500 });
  }
}
