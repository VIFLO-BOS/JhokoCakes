"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { drainAfterResponse, retryOutboxEvent } from "@/server/outbox/dispatch";
import { RATE_LIMITS } from "@/server/rate-limit";

/** Actions offered from the staff overview's system alerts (ARCHITECTURE §22.5). */

const retryTaskSchema = z.object({ eventId: z.uuid() });

/** Puts a background task that failed after every retry back in the queue, then tries it straight away. */
export const retryFailedTaskAction = action(
  { name: "overview.retryTask", access: "order:manage", input: retryTaskSchema, rateLimit: RATE_LIMITS.staffWrite },
  async ({ input, user, ip }) => {
    await retryOutboxEvent(input.eventId);
    await audit({ actor: user, action: "outbox.retry", entityType: "outbox_event", entityId: input.eventId, summary: "Put a failed background task back in the queue.", ip });
    drainAfterResponse();
  },
);
