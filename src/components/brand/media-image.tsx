"use client";

import Image from "next/image";
import { imageLoader } from "@/lib/image-loader";
import { PLACEHOLDER_COLOUR, focusPosition, imageSrc } from "@/lib/media";
import { cn } from "@/lib/utils";
import type { MediaImage } from "@/modules/catalog/types";

/**
 * Renders a stored image through next/image with our loader (Cloudinary, or the local media route), the image's dominant colour
 * as the placeholder (so layouts never jump), and its focus point respected when cropped.
 *
 * `fill` mode: the parent must be `relative` with a defined size or aspect ratio.
 * Always pass an accurate `sizes` so phones never download desktop images.
 */

type Props = {
  image: Pick<MediaImage, "provider" | "publicId" | "width" | "height" | "alt" | "dominantColour" | "focusY">;
  sizes: string;
  /** Fill the parent (cropping to cover) instead of using the image's own dimensions. */
  fill?: boolean;
  /** Only for the one image that is the largest thing on first view. */
  priority?: boolean;
  /** Overrides the stored alt text. Pass "" for purely decorative use. */
  alt?: string;
  className?: string;
};

export function MediaImg({ image, sizes, fill = false, priority = false, alt, className }: Props) {
  const style = { backgroundColor: image.dominantColour ?? PLACEHOLDER_COLOUR, objectPosition: focusPosition(image) };
  if (fill) {
    return <Image loader={imageLoader} src={imageSrc(image)} alt={alt ?? image.alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} style={style} />;
  }
  return <Image loader={imageLoader} src={imageSrc(image)} alt={alt ?? image.alt} width={image.width} height={image.height} sizes={sizes} priority={priority} className={cn("h-auto w-full", className)} style={style} />;
}
