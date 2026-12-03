import type { MediaImage } from "@/modules/catalog/types";

/** Helpers for turning a stored image reference into something an <Image> can use. Safe in the browser. */

type ImageRef = Pick<MediaImage, "provider" | "publicId">;

/** The `src` to pass to next/image. The loader in lib/image-loader.ts understands these prefixes. */
export function imageSrc(image: ImageRef): string {
  return image.provider === "cloudinary" ? `cld:${image.publicId}` : `local:${image.publicId}`;
}

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

/**
 * A fixed-size, cropped URL for places that cannot use next/image:
 * Open Graph images, structured data, emails.
 */
export function imageUrl(image: ImageRef, options: { width: number; height?: number; siteUrl?: string }): string {
  const { width, height } = options;
  if (image.provider === "cloudinary") {
    const crop = height ? `c_fill,g_auto,w_${width},h_${height}` : `c_limit,w_${width}`;
    return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,${crop}/${image.publicId}`;
  }
  const base = options.siteUrl?.replace(/\/$/, "") ?? "";
  return `${base}/media/${image.publicId}?w=${width}${height ? `&h=${height}` : ""}`;
}

/** CSS `object-position` that keeps the image's subject in view when it is cropped. */
export function focusPosition(image: Pick<MediaImage, "focusY"> | null | undefined): string {
  return `50% ${image?.focusY ?? 50}%`;
}

export function aspectRatio(image: Pick<MediaImage, "width" | "height">): number {
  return image.height > 0 ? image.width / image.height : 1;
}

/** Neutral warm placeholder used when an image has no recorded dominant colour. */
export const PLACEHOLDER_COLOUR = "#EAD8D0";
