/**
 * The image loader passed to every next/image through <MediaImg> (ARCHITECTURE §13.1).
 *
 * An image `src` is one of:
 *   "cld:<publicId>"    → served and resized by Cloudinary (automatic format and quality)
 *   "local:<publicId>"  → served by /media, which resizes with sharp (development and seeded samples)
 *   anything else       → returned unchanged (static files in /public)
 *
 * Build `src` values with `imageSrc()` from "@/lib/media", never by hand.
 */

type LoaderInput = { src: string; width: number; quality?: number };

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

export function imageLoader({ src, width, quality }: LoaderInput): string {
  if (src.startsWith("cld:")) {
    const publicId = src.slice(4);
    const q = quality ? `q_${quality}` : "q_auto";
    return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,${q},c_limit,w_${width}/${publicId}`;
  }
  if (src.startsWith("local:")) {
    const publicId = src.slice(6);
    return `/media/${publicId}?w=${width}${quality ? `&q=${quality}` : ""}`;
  }
  // Static asset: next/image still needs the width to appear in the URL to build a srcset.
  return src.includes("?") ? `${src}&w=${width}` : `${src}?w=${width}`;
}
