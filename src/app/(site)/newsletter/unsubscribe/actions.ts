"use server";

import { z } from "zod";
import { AppError } from "@/lib/result";
import { action } from "@/server/action";
import { RATE_LIMITS } from "@/server/rate-limit";
import { unsubscribeFromNewsletter } from "@/modules/content";

/** Confirms an unsubscribe from the link in a newsletter email. The link's token is checked again here. */
export const unsubscribeNewsletter = action(
  {
    name: "newsletter.unsubscribe",
    access: "public",
    input: z.object({ email: z.string().trim().min(3).max(200), token: z.string().trim().min(10).max(100) }),
    rateLimit: RATE_LIMITS.newsletter,
  },
  async ({ input }) => {
    const done = await unsubscribeFromNewsletter(input.email, input.token);
    if (!done) throw new AppError("invalid_link", "This unsubscribe link does not work. Please use the link in our most recent email.");
    return { unsubscribed: true };
  },
);
