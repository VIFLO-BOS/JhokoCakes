import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getCurrentUserFresh } from "@/server/auth/session";
import { isStaffRole } from "@/server/auth/permissions";
import { isPrivatePublicId, localMediaRoot, signPrivatePath } from "@/server/media";
import { safeEqual } from "@/server/request";

/**
 * Serves locally stored images, resized on demand: uploads made without Cloudinary
 * (development) and the seeded sample photographs. With Cloudinary configured, images
 * are served by Cloudinary instead and this route only ever sees the seeded samples.
 *
 *   /media/seed/cake-red-velvet?w=640        → seed-assets/images/cake-red-velvet.jpg
 *   /media/jhoko/products/abc123?w=640       → .data/media/jhoko/products/abc123.<ext>
 *   /media/jhoko/private/…?w=800&exp=…&sig=… → private; needs a valid signature or a staff session
 */

export const runtime = "nodejs";

const WIDTHS = [64, 96, 160, 240, 250, 320, 420, 640, 768, 800, 1024, 1200, 1280, 1536, 1920, 2400];
const EXTENSIONS = ["jpg", "png", "webp", "heic"];

function nearestWidth(requested: number): number {
  return WIDTHS.find((width) => width >= requested) ?? WIDTHS[WIDTHS.length - 1]!;
}

async function findSource(publicId: string): Promise<string | null> {
  if (publicId.startsWith("seed/")) {
    const name = publicId.slice(5);
    if (!/^[a-z0-9-]+$/.test(name)) return null;
    const file = path.join(process.cwd(), "seed-assets", "images", `${name}.jpg`);
    return (await stat(file).catch(() => null)) ? file : null;
  }
  const root = localMediaRoot();
  const base = path.resolve(root, publicId);
  if (!base.startsWith(root + path.sep)) return null;
  for (const extension of EXTENSIONS) {
    const candidate = `${base}.${extension}`;
    if (await stat(candidate).catch(() => null)) return candidate;
  }
  return null;
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await context.params;
  const publicId = segments.join("/");
  if (!/^[A-Za-z0-9/_-]+$/.test(publicId) || publicId.includes("..")) return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const isPrivate = isPrivatePublicId(publicId);
  if (isPrivate) {
    const expires = Number(url.searchParams.get("exp"));
    const signature = url.searchParams.get("sig") ?? "";
    const signed = Number.isFinite(expires) && expires > Date.now() / 1000 && safeEqual(signPrivatePath(publicId, expires), signature);
    if (!signed) {
      const user = await getCurrentUserFresh();
      if (!user || !isStaffRole(user.role)) return new Response("Not found", { status: 404 });
    }
  }

  const source = await findSource(publicId);
  if (!source) return new Response("Not found", { status: 404 });

  const width = nearestWidth(Math.max(1, Math.min(2400, Number(url.searchParams.get("w")) || 1024)));
  const heightParam = Number(url.searchParams.get("h"));
  const height = Number.isFinite(heightParam) && heightParam > 0 ? Math.min(2400, Math.round(heightParam)) : null;
  const quality = Math.max(40, Math.min(90, Number(url.searchParams.get("q")) || 72));
  const webp = (request.headers.get("accept") ?? "").includes("image/webp");
  const format = webp ? "webp" : "jpeg";

  const cacheKey = createHash("sha1").update(`${publicId}|${width}|${height ?? ""}|${quality}|${format}`).digest("hex");
  const cacheFile = path.join(process.cwd(), ".data", "media-cache", cacheKey.slice(0, 2), `${cacheKey}.${format}`);
  const headers = {
    "Content-Type": `image/${format}`,
    "Cache-Control": isPrivate ? "private, max-age=300" : "public, max-age=31536000, immutable",
    Vary: "Accept",
    "X-Content-Type-Options": "nosniff",
  };

  const cachedFile = await readFile(cacheFile).catch(() => null);
  if (cachedFile) return new Response(new Uint8Array(cachedFile), { headers });

  try {
    const pipeline = sharp(await readFile(source))
      .rotate()
      .resize({ width, height: height ?? undefined, fit: height ? "cover" : "inside", position: "attention", withoutEnlargement: true });
    const output = format === "webp" ? await pipeline.webp({ quality }).toBuffer() : await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();
    // The disk cache is a convenience: on a read-only host (Vercel) the write fails and the
    // response is still served, with the CDN caching it instead.
    await mkdir(path.dirname(cacheFile), { recursive: true })
      .then(() => writeFile(cacheFile, output))
      .catch(() => undefined);
    return new Response(new Uint8Array(output), { headers });
  } catch {
    return new Response("Could not process image", { status: 500 });
  }
}
