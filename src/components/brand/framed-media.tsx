import { cn } from "@/lib/utils";
import type { MediaImage } from "@/modules/catalog/types";
import { MediaImg } from "@/components/brand/media-image";

/**
 * Editorial photography: rounded, cropped to a set aspect ratio, with an inset hairline frame.
 * Used for hero, story, collection and call-to-action images.
 */

const RATIOS = {
  square: "aspect-square",
  portrait: "aspect-[4/5]",
  landscape: "aspect-[3/2]",
  wide: "aspect-[16/9]",
  panorama: "aspect-[4/3] sm:aspect-[21/9]",
  tall: "aspect-[3/4]",
  /** No fixed ratio: the caller sets the height (for panels whose height follows their text). */
  none: "",
} as const;

type Props = {
  image: MediaImage;
  ratio?: keyof typeof RATIOS;
  sizes: string;
  priority?: boolean;
  /** Draw the inset hairline. On by default. */
  framed?: boolean;
  /** A dark-to-clear wash at the bottom, for when text sits over the image. */
  scrim?: boolean;
  alt?: string;
  className?: string;
  children?: React.ReactNode;
};

export function FramedMedia({ image, ratio = "landscape", sizes, priority, framed = true, scrim = false, alt, className, children }: Props) {
  return (
    <div className={cn("relative isolate overflow-hidden rounded-media bg-blush", RATIOS[ratio], framed && "media-frame", className)}>
      <MediaImg image={image} sizes={sizes} fill priority={priority} alt={alt} />
      {scrim ? <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-deep/70 via-deep/15 to-transparent" /> : null}
      {children ? <div className="absolute inset-0 z-10">{children}</div> : null}
    </div>
  );
}
