"use server";

import { z } from "zod";
import { AppError } from "@/lib/result";
import { action } from "@/server/action";
import { can, isStaffRole } from "@/server/auth/permissions";
import { PURPOSE_RULES, UPLOAD_PURPOSES, createUploadTicket, isPrivatePublicId, privateImageUrl, verifyUpload } from "@/server/media";
import { RATE_LIMITS } from "@/server/rate-limit";

/**
 * Upload actions used by <ImageUploader>. Customer-facing purposes (inquiry, cart-reference)
 * are open to guests and rate-limited; every other purpose needs the staff upload permission.
 */

const purposeSchema = z.enum(UPLOAD_PURPOSES);

function assertAllowed(purpose: z.infer<typeof purposeSchema>, user: { role: Parameters<typeof isStaffRole>[0] } | null) {
  if (!PURPOSE_RULES[purpose].staffOnly) return;
  if (!user || !isStaffRole(user.role) || !can(user, "media:upload")) throw new AppError("forbidden", "You do not have permission to upload images here.");
}

export const requestUploadTicket = action({ name: "media.ticket", access: "public", input: z.object({ purpose: purposeSchema }), rateLimit: RATE_LIMITS.uploadSign }, async ({ input, user }) => {
  assertAllowed(input.purpose, user);
  return createUploadTicket(input.purpose);
});

const responseSchema = z.object({
  public_id: z.string().max(300),
  version: z.union([z.number(), z.string()]),
  signature: z.string().max(200),
  width: z.number(),
  height: z.number(),
  format: z.string().max(10),
  bytes: z.number(),
  resource_type: z.string().max(20).optional(),
  type: z.string().max(20).optional(),
});

export const confirmUpload = action(
  { name: "media.confirm", access: "public", input: z.object({ purpose: purposeSchema, response: responseSchema }), rateLimit: RATE_LIMITS.uploadSign },
  async ({ input, user }) => {
    assertAllowed(input.purpose, user);
    const verified = await verifyUpload(input.purpose, input.response);
    return {
      provider: verified.provider,
      publicId: verified.publicId,
      width: verified.width,
      height: verified.height,
      /** Private images cannot be shown through the public loader; this short-lived URL previews them. */
      previewUrl: isPrivatePublicId(verified.publicId) ? privateImageUrl(verified, 400) : null,
    };
  },
);
