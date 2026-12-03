import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Metadata } from "sharp";
import { NextResponse } from "next/server";
import { env } from "@/server/env";
import { logger } from "@/server/logger";
import { PURPOSE_RULES, localMediaRoot, signLocalResult, verifyLocalTicket } from "@/server/media";
import { rateLimit, RATE_LIMITS } from "@/server/rate-limit";
import { clientIp, shortId } from "@/server/request";

/**
 * Development stand-in for Cloudinary's upload endpoint. It accepts the same kind of signed
 * ticket and returns the same shape of response, so the rest of the upload flow is identical.
 * It does not exist once Cloudinary is configured, and never in production.
 */

export const runtime = "nodejs";

const FORMAT_EXTENSION: Record<string, string> = { jpeg: "jpg", png: "png", webp: "webp", heif: "heic" };

export async function POST(request: Request) {
  if (env.cloudinaryConfigured || env.isProduction) return NextResponse.json({ error: { message: "Not found" } }, { status: 404 });

  const limit = await rateLimit("upload.local", await clientIp(), RATE_LIMITS.uploadSign);
  if (!limit.allowed) return NextResponse.json({ error: { message: "Too many uploads. Please wait a moment." } }, { status: 429 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: { message: "Invalid upload." } }, { status: 400 });
  }
  const purpose = String(form.get("purpose") ?? "");
  const expires = String(form.get("expires") ?? "");
  const signature = String(form.get("signature") ?? "");
  const file = form.get("file");
  if (!verifyLocalTicket(purpose, expires, signature)) return NextResponse.json({ error: { message: "This upload link has expired. Please try again." } }, { status: 401 });
  if (!(file instanceof File)) return NextResponse.json({ error: { message: "No file was sent." } }, { status: 400 });

  const rule = PURPOSE_RULES[purpose];
  if (file.size > rule.maxBytes) return NextResponse.json({ error: { message: "That image is too large." } }, { status: 413 });

  const buffer = Buffer.from(await file.arrayBuffer());
  let metadata: Metadata;
  try {
    // Reading the image is the type check: the declared content type is never trusted.
    metadata = await sharp(buffer, { failOn: "error" }).metadata();
  } catch {
    return NextResponse.json({ error: { message: "That file is not a supported image." } }, { status: 415 });
  }
  const extension = FORMAT_EXTENSION[metadata.format ?? ""];
  if (!extension || !metadata.width || !metadata.height || metadata.width > 12000 || metadata.height > 12000) {
    return NextResponse.json({ error: { message: "That file is not a supported image." } }, { status: 415 });
  }

  // EXIF orientation swaps the stored dimensions for rotated photos.
  const rotated = (metadata.orientation ?? 1) >= 5;
  const width = rotated ? metadata.height : metadata.width;
  const height = rotated ? metadata.width : metadata.height;

  const publicId = `${rule.folder}/${Date.now().toString(36)}${shortId(10)}`;
  const target = path.join(localMediaRoot(), `${publicId}.${extension}`);
  try {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, buffer);
  } catch (error) {
    logger.error("upload.local_write_failed", { error });
    return NextResponse.json({ error: { message: "The image could not be saved." } }, { status: 500 });
  }

  const version = Math.floor(Date.now() / 1000);
  return NextResponse.json({
    public_id: publicId,
    version,
    signature: signLocalResult(publicId, version),
    width,
    height,
    format: extension,
    bytes: buffer.length,
    resource_type: "image",
    type: rule.isPrivate ? "authenticated" : "upload",
  });
}
