"use server";

import { z } from "zod";
import { action } from "@/server/action";
import { audit } from "@/server/audit";
import { RATE_LIMITS } from "@/server/rate-limit";
import { setContentItemPublished } from "@/modules/content/staff-content";

/** Shows or hides a testimonial, question or gallery photo without touching anything else about it. */
export const setContentItemPublishedAction = action(
  {
    name: "content.item.publish",
    access: "content:write",
    rateLimit: RATE_LIMITS.staffWrite,
    input: z.object({ kind: z.enum(["testimonials", "faqs", "gallery"]), id: z.string().regex(/^[a-f0-9]{24}$/i, "Unknown item"), isPublished: z.boolean() }),
  },
  async ({ input, user, ip }) => {
    const result = await setContentItemPublished(input.kind, input.id, input.isPublished);
    const entityType = input.kind === "testimonials" ? "testimonial" : input.kind === "faqs" ? "faq" : "galleryItem";
    await audit({
      actor: user,
      action: `${entityType === "galleryItem" ? "gallery" : entityType}.${input.isPublished ? "publish" : "unpublish"}`,
      entityType,
      entityId: input.id,
      summary: `${input.isPublished ? "Showed" : "Hid"} ${result.summary} on the site`,
      changes: { isPublished: input.isPublished },
      ip,
    });
    return { id: result.id, isPublished: result.isPublished };
  },
);
