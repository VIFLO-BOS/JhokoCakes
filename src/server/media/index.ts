import "server-only";
import { createHash, createHmac } from "node:crypto";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/result";
import { col, newId } from "@/server/db/mongo";
import { prisma } from "@/server/db/prisma";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { safeEqual } from "@/server/request";

/**
 * Image storage (ARCHITECTURE §13).
 *
 *   Cloudinary configured → the browser uploads straight to Cloudinary with a short-lived
 *                           signature from us. Files never pass through our server.
 *   not configured (dev)  → the browser uploads to /api/uploads/local, which stores files
 *                           under .data/media. Same flow, same checks, no account needed.
 *
 * Either way the signature fixes where the file goes and what it may be, and the server
 * verifies the result before accepting a reference to it.
 */

export const UPLOAD_PURPOSES = ["product", "category", "content", "gallery", "testimonial", "inquiry", "cart-reference"] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

type PurposeRule = { folder: string; isPrivate: boolean; maxBytes: number; staffOnly: boolean };

const MB = 1024 * 1024;

export const PURPOSE_RULES: Record<UploadPurpose, PurposeRule> = {
  product: { folder: "jhoko/products", isPrivate: false, maxBytes: 10 * MB, staffOnly: true },
  category: { folder: "jhoko/categories", isPrivate: false, maxBytes: 10 * MB, staffOnly: true },
  content: { folder: "jhoko/content", isPrivate: false, maxBytes: 10 * MB, staffOnly: true },
  gallery: { folder: "jhoko/gallery", isPrivate: false, maxBytes: 10 * MB, staffOnly: true },
  testimonial: { folder: "jhoko/testimonials", isPrivate: false, maxBytes: 5 * MB, staffOnly: true },
  // Customer uploads are private: only the customer and staff can view them (§13.3).
  inquiry: { folder: "jhoko/private/inquiries", isPrivate: true, maxBytes: 8 * MB, staffOnly: false },
  "cart-reference": { folder: "jhoko/private/references", isPrivate: true, maxBytes: 8 * MB, staffOnly: false },
};

export const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "heic", "heif"] as const;
const SIGNATURE_TTL_SECONDS = 10 * 60;

export function isPrivatePublicId(publicId: string): boolean {
  return publicId.startsWith("jhoko/private/") || publicId.startsWith("private/");
}

function hmac(value: string): string {
  return createHmac("sha256", env.BETTER_AUTH_SECRET).update(`media:${value}`).digest("hex");
}

// ─────────────────────────────── Signing ───────────────────────────────

export type UploadTicket = {
  provider: "cloudinary" | "local";
  url: string;
  /** Form fields to send alongside the file, exactly as given. */
  fields: Record<string, string>;
  maxBytes: number;
  accept: string;
};

function cloudinarySignature(params: Record<string, string>): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${toSign}${env.CLOUDINARY_API_SECRET}`).digest("hex");
}

/** Issues a short-lived permission to upload one image for a purpose. */
export function createUploadTicket(purpose: UploadPurpose): UploadTicket {
  const rule = PURPOSE_RULES[purpose];
  const accept = "image/jpeg,image/png,image/webp,image/heic,image/heif";

  if (env.cloudinaryConfigured) {
    const params: Record<string, string> = {
      allowed_formats: ALLOWED_FORMATS.join(","),
      folder: rule.folder,
      timestamp: String(Math.floor(Date.now() / 1000)),
      ...(rule.isPrivate ? { type: "authenticated" } : {}),
    };
    return {
      provider: "cloudinary",
      url: `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      fields: { ...params, api_key: env.CLOUDINARY_API_KEY!, signature: cloudinarySignature(params) },
      maxBytes: rule.maxBytes,
      accept,
    };
  }

  if (env.isProduction) throw new AppError("uploads_unavailable", "Image uploads are not set up yet.");
  const expires = String(Math.floor(Date.now() / 1000) + SIGNATURE_TTL_SECONDS);
  return {
    provider: "local",
    url: "/api/uploads/local",
    fields: { purpose, expires, signature: hmac(`ticket:${purpose}:${expires}`) },
    maxBytes: rule.maxBytes,
    accept,
  };
}

/** Checks a local upload ticket. Used by the local upload route. */
export function verifyLocalTicket(purpose: string, expires: string, signature: string): purpose is UploadPurpose {
  if (!(UPLOAD_PURPOSES as readonly string[]).includes(purpose)) return false;
  if (!/^\d+$/.test(expires) || Number(expires) < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(hmac(`ticket:${purpose}:${expires}`), signature);
}

/** Signs the result of a local upload so it can be verified like a Cloudinary response. */
export function signLocalResult(publicId: string, version: number): string {
  return hmac(`result:${publicId}:${version}`);
}

// ─────────────────────────────── Verification ───────────────────────────────

export type UploadResponse = {
  public_id?: unknown;
  version?: unknown;
  signature?: unknown;
  width?: unknown;
  height?: unknown;
  format?: unknown;
  bytes?: unknown;
  resource_type?: unknown;
  type?: unknown;
};

export type VerifiedUpload = { provider: "cloudinary" | "local"; publicId: string; width: number; height: number; format: string; bytes: number };

/**
 * Verifies what the browser reports back after uploading (ARCHITECTURE §13.3): the response
 * must carry the storage provider's signature, sit in the folder for this purpose, and be an
 * image of an allowed type and size. A forged or mismatched reference is rejected.
 */
export async function verifyUpload(purpose: UploadPurpose, response: UploadResponse): Promise<VerifiedUpload> {
  const rule = PURPOSE_RULES[purpose];
  const reject = (message = "That upload could not be verified. Please try again.") => new AppError("upload_invalid", message);

  const publicId = typeof response.public_id === "string" ? response.public_id : "";
  const version = typeof response.version === "number" ? response.version : Number(response.version);
  const signature = typeof response.signature === "string" ? response.signature : "";
  const width = Number(response.width);
  const height = Number(response.height);
  const bytes = Number(response.bytes);
  const format = typeof response.format === "string" ? response.format.toLowerCase() : "";
  if (!publicId || !Number.isFinite(version) || !signature || !/^[A-Za-z0-9/_-]+$/.test(publicId)) throw reject();
  if (!publicId.startsWith(`${rule.folder}/`)) throw reject();
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 20000 || height > 20000) throw reject();
  if (!(ALLOWED_FORMATS as readonly string[]).includes(format)) throw reject("That file type is not supported. Please upload a JPEG, PNG or WebP image.");

  const provider: "cloudinary" | "local" = env.cloudinaryConfigured ? "cloudinary" : "local";
  if (provider === "cloudinary") {
    const expected = createHash("sha1").update(`public_id=${publicId}&version=${version}${env.CLOUDINARY_API_SECRET}`).digest("hex");
    if (!safeEqual(expected, signature)) throw reject();
    if (response.resource_type !== "image") throw reject();
    if (rule.isPrivate && response.type !== "authenticated") throw reject();
  } else if (!safeEqual(signLocalResult(publicId, version), signature)) {
    throw reject();
  }

  if (!Number.isFinite(bytes) || bytes > rule.maxBytes) {
    await deleteAsset({ provider, publicId }).catch(() => undefined);
    throw reject(`That image is too large. The limit is ${Math.round(rule.maxBytes / MB)} MB.`);
  }

  // Track it until a form claims it, so abandoned uploads can be cleaned up.
  await (await col("pendingUploads")).updateOne(
    { publicId },
    { $setOnInsert: { _id: newId(), provider, publicId, purpose, createdAt: new Date() } },
    { upsert: true },
  );
  return { provider, publicId, width, height, format, bytes };
}

/** Marks uploads as used by a saved record, so the clean-up job leaves them alone. */
export async function claimUploads(publicIds: string[]): Promise<void> {
  if (publicIds.length === 0) return;
  await (await col("pendingUploads")).deleteMany({ publicId: { $in: publicIds } });
}

/** True when every id is an upload this server verified and nobody has claimed yet. */
export async function arePendingUploads(publicIds: string[], purpose: UploadPurpose): Promise<boolean> {
  if (publicIds.length === 0) return true;
  const unique = [...new Set(publicIds)];
  const count = await (await col("pendingUploads")).countDocuments({ publicId: { $in: unique }, purpose });
  return count === unique.length;
}

/** Like arePendingUploads, for stored asset references: each one's provider must also be the one it was verified with. */
export async function arePendingAssets(assets: { provider: string; publicId: string }[], purpose: UploadPurpose): Promise<boolean> {
  if (assets.length === 0) return true;
  const unique = [...new Set(assets.map((asset) => asset.publicId))];
  const found = await (await col("pendingUploads")).find({ publicId: { $in: unique }, purpose }, { projection: { publicId: 1, provider: 1 } }).toArray();
  const providers = new Map(found.map((upload) => [upload.publicId, upload.provider]));
  return assets.every((asset) => providers.get(asset.publicId) === asset.provider);
}

/**
 * Customer reference photos (purpose "cart-reference") wait in pendingUploads until checkout claims
 * them. Of the given ids, returns those a live cart line still holds, and those an order already
 * uses (claimed late, for example because the claim at checkout failed).
 */
async function referencePhotosInUse(publicIds: string[]): Promise<{ inCarts: Set<string>; inOrders: Set<string> }> {
  const inCarts = new Set<string>();
  const inOrders = new Set<string>();
  if (publicIds.length === 0) return { inCarts, inOrders };
  const wanted = new Set(publicIds);
  const carts = await (await col("carts"))
    .find({ "items.selections.assets.publicId": { $in: publicIds }, expiresAt: { $gt: new Date() } }, { projection: { "items.selections.assets.publicId": 1 } })
    .toArray();
  for (const cart of carts) {
    for (const item of cart.items) for (const selection of item.selections) for (const asset of selection.assets ?? []) if (wanted.has(asset.publicId)) inCarts.add(asset.publicId);
  }
  const rows = await prisma.$queryRaw<{ publicId: string }[]>`
    SELECT DISTINCT asset->>'publicId' AS "publicId"
    FROM "order_item_customisations" c,
      jsonb_array_elements(CASE WHEN jsonb_typeof(c."assets") = 'array' THEN c."assets" ELSE '[]'::jsonb END) AS asset
    WHERE c."assets" IS NOT NULL AND asset->>'publicId' = ANY(${publicIds}::text[])`;
  for (const row of rows) inOrders.add(row.publicId);
  return { inCarts, inOrders };
}

// ─────────────────────────────── Deleting ───────────────────────────────

export function localMediaRoot(): string {
  return path.join(process.cwd(), ".data", "media");
}

export async function deleteAsset(asset: { provider: "cloudinary" | "local"; publicId: string }): Promise<void> {
  if (asset.provider === "cloudinary") {
    if (!env.cloudinaryConfigured) return;
    const params: Record<string, string> = { public_id: asset.publicId, timestamp: String(Math.floor(Date.now() / 1000)), ...(isPrivatePublicId(asset.publicId) ? { type: "authenticated" } : {}) };
    const body = new URLSearchParams({ ...params, api_key: env.CLOUDINARY_API_KEY!, signature: cloudinarySignature(params) });
    const response = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/destroy`, { method: "POST", body, signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error(`Cloudinary destroy failed: HTTP ${response.status}`);
    return;
  }
  if (asset.publicId.startsWith("seed/")) return;
  const root = localMediaRoot();
  const target = path.resolve(root, asset.publicId);
  if (!target.startsWith(root + path.sep)) return;
  for (const extension of ["jpg", "png", "webp", "heic"]) await unlink(`${target}.${extension}`).catch(() => undefined);
}

/**
 * Deletes uploads nobody claimed within a day (ARCHITECTURE §13.3). Part of the daily job.
 * A reference photo in a live cart is kept and looked at again a day later; one an order uses is
 * claimed for it. A photo that never reaches an order goes once no live cart holds it.
 */
export async function purgeAbandonedUploads(olderThanMs = 24 * 60 * 60 * 1000, limit = 200): Promise<number> {
  const pending = await col("pendingUploads");
  const stale = await pending
    .find({ createdAt: { $lt: new Date(Date.now() - olderThanMs) } })
    .limit(limit)
    .toArray();
  const { inCarts, inOrders } = await referencePhotosInUse(stale.filter((upload) => upload.purpose === "cart-reference").map((upload) => upload.publicId));
  if (inOrders.size > 0) await claimUploads([...inOrders]);
  const stillInCarts = [...inCarts].filter((publicId) => !inOrders.has(publicId));
  if (stillInCarts.length > 0) await pending.updateMany({ publicId: { $in: stillInCarts } }, { $set: { createdAt: new Date() } });

  let removed = 0;
  for (const upload of stale) {
    if (inCarts.has(upload.publicId) || inOrders.has(upload.publicId)) continue;
    try {
      await deleteAsset({ provider: upload.provider, publicId: upload.publicId });
      await pending.deleteOne({ _id: upload._id });
      removed += 1;
    } catch (error) {
      logger.warn("media.purge_failed", { publicId: upload.publicId, error });
    }
  }
  return removed;
}

// ─────────────────────────────── Private delivery ───────────────────────────────

const PRIVATE_URL_TTL_SECONDS = 15 * 60;

/** Signature for a private local image URL. The local /media route checks it. */
export function signPrivatePath(publicId: string, expires: number): string {
  return hmac(`private:${publicId}:${expires}`).slice(0, 40);
}

/**
 * A short-lived URL for a private customer image, for staff and the owner to view (§13.3).
 * The caller must already have checked that the viewer may see it.
 */
export function privateImageUrl(asset: { provider: "cloudinary" | "local"; publicId: string }, width = 800): string {
  if (asset.provider === "cloudinary") {
    // Cloudinary signed delivery: "s--" + first 8 characters of base64url(sha1(path + secret)) + "--".
    const transformation = `f_auto,q_auto,c_limit,w_${width}`;
    const toSign = `${transformation}/${asset.publicId}`;
    const signature = createHash("sha1").update(`${toSign}${env.CLOUDINARY_API_SECRET}`).digest("base64url").slice(0, 8);
    return `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/authenticated/s--${signature}--/${toSign}`;
  }
  const expires = Math.floor(Date.now() / 1000) + PRIVATE_URL_TTL_SECONDS;
  return `/media/${asset.publicId}?w=${width}&exp=${expires}&sig=${signPrivatePath(asset.publicId, expires)}`;
}
