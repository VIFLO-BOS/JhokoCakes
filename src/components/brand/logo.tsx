import Link from "next/link";
import {
  CakeSlice,
  Cookie,
  Croissant,
  GlassWater,
  Gift,
  type LucideIcon,
} from "lucide-react";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import type {
  CategoryGlyph as Glyph,
  ProductType,
} from "@/modules/catalog/types";
import logo136 from "./assets/logo-136.png";
import logo272 from "./assets/logo-272.png";
import logo408 from "./assets/logo-408.png";
import logo680 from "./assets/logo-680.png";
import symbol160 from "./assets/symbol-160.png";
import symbol48 from "./assets/symbol-48.png";

/**
 * The bakery's own logo: "Jhoko" in script with a chef's hat, "cakes & more" and two ears of
 * wheat, in gold on a clear background. The files in `assets` are cut from the supplied artwork
 * with the empty canvas and its soft shadow removed. Never redraw, recolour or stretch it.
 */

const LOGO_SOURCES = [logo136, logo272, logo408, logo680]
  .map((file) => `${file.src} ${file.width}w`)
  .join(", ");
  
const LOGO_RATIO = logo680.width / logo680.height;

type LogoSize = "nav" | "sm" | "md" | "lg";

/**
 * Heights only: the width follows. `nav` is four ninths of the site navigation's bar (32px in the
 * 72px bar) and never under 28px, where "cakes & more" stops being readable, so it can never push
 * the bar taller. `px` is the tallest it gets, which tells the browser which file to fetch.
 */
const SIZES: Record<LogoSize, { box: string; px: number }> = {
  nav: { box: "h-[max(1.75rem,calc(var(--nav-pill)*0.4445))]", px: 32 },
  sm: { box: "h-8", px: 32 },
  md: { box: "h-14", px: 56 },
  lg: { box: "h-10", px: 40 },
};

/** The full logo. Its width is set by its height, so it keeps its shape everywhere. */
export function Logo({
  size = "md",
  className,
}: {
  size?: LogoSize;
  className?: string;
}) {
  const { box, px } = SIZES[size];
  return (
    // A fixed file bundled with the site: there is nothing for the image optimiser to do.
    <img
      src={logo272.src}
      srcSet={LOGO_SOURCES}
      sizes={`${Math.ceil(px * LOGO_RATIO)}px`}
      width={logo680.width}
      height={logo680.height}
      alt={SITE_NAME}
      draggable={false}
      className={cn("block w-auto max-w-none shrink-0", box, className)}
    />
  );
}

/** The logo as the link to the home page. */
export function LogoLink({
  size,
  className,
  logoClassName,
}: {
  size?: LogoSize;
  className?: string;
  logoClassName?: string;
}) {
  return (
    <Link
      href="/"
      aria-label={`${SITE_NAME} home`}
      className={cn("inline-flex min-h-11 items-center", className)}
    >
      <Logo size={size} className={logoClassName} />
    </Link>
  );
}

/** The logo's "J" alone, for places too small for the whole logo. Decorative: the name is always nearby. */
export function BrandSymbol({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  // The small file is drawn a little heavier, so the thin ends of the stroke survive.
  const file = size <= 24 ? symbol48 : symbol160;
  return (
    <img
      src={file.src}
      width={size}
      height={size}
      alt=""
      draggable={false}
      className={cn("shrink-0 object-contain", className)}
      style={{ width: size, height: size }}
    />
  );
}

// The stored value "sparkle" is the catch-all glyph. It is drawn as a biscuit: the site uses no sparkle icons.
const GLYPHS: Record<Glyph, LucideIcon> = {
  cake: CakeSlice,
  chops: Croissant,
  drink: GlassWater,
  gift: Gift,
  sparkle: Cookie,
};
const TYPE_GLYPH: Record<ProductType, Glyph> = {
  cake: "cake",
  small_chops: "chops",
  drink: "drink",
  other: "sparkle",
};

/** The small pictogram for a category or product type. Decorative: pair it with visible text. */
export function CategoryGlyph({
  glyph,
  type,
  className,
}: {
  glyph?: Glyph;
  type?: ProductType;
  className?: string;
}) {
  const Icon = GLYPHS[glyph ?? (type ? TYPE_GLYPH[type] : "sparkle")];
  return (
    <Icon
      aria-hidden
      className={cn("size-[1.125rem]", className)}
      strokeWidth={1.75}
    />
  );
}
