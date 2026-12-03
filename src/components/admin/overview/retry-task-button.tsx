"use client";

import { RotateCw } from "lucide-react";
import { retryFailedTaskAction } from "@/modules/analytics/overview-actions";
import { useAction } from "@/components/admin/catalog/shared";
import { Button } from "@/components/ui/button";

/** Puts one failed background task back in the queue. */
export function RetryTaskButton({ eventId, label }: { eventId: string; label: string }) {
  const { pending, run } = useAction();
  return (
    <Button variant="secondary" size="sm" className="min-h-11" loading={pending} aria-label={`Retry ${label}`} onClick={() => void run(() => retryFailedTaskAction({ eventId }), { success: "Task put back in the queue. It runs again in a moment." })}>
      <RotateCw aria-hidden="true" />
      Retry
    </Button>
  );
}
