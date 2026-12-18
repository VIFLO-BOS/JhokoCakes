import Image from "next/image";
import Link from "next/link";
import { CakeSlice, Croissant, GlassWater, Gift, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CategoryGlyph as Glyph, ProductType } from "@/modules/catalog/types";

/**
 * The business's logo: "Jhoko, cakes & more" in gold script inside an oval, with a chef's hat.
 * The artwork is gold on black and only reads well that way, so it is never placed on a light
 * surface directly: `light` is the bare gold artwork for dark surfaces (navigation, footer), and
 * `dark` is the same artwork as an emblem on its own rounded black field, for light pages.
 * Size it with a height class: the width follows.
 * Files: public/brand/jhoko-logo-gold.png and jhoko-logo.png.
 */
export function Logo({ className, tone = "dark", priority = false }: { className?: string; tone?: "dark" | "light"; priority?: boolean }) {
  return (
    <Image
      src={tone === "dark" ? "/brand/jhoko-logo.png" : "/brand/jhoko-logo-gold.png"}
      alt="Jhoko Cakes & more"
      width={tone === "dark" ? 692 : 568}
      height={tone === "dark" ? 658 : 540}
      priority={priority}
      // Shown at most 120px wide; sharp screens take the 240px rendition.
      sizes="120px"
      className={cn("h-12 w-auto max-w-none", className)}
    />
  );
}

export function LogoLink({ className, logoClassName, tone }: { className?: string; logoClassName?: string; tone?: "dark" | "light" }) {
  return (
    <Link href="/" aria-label="Jhoko Cakes home" className={cn("inline-flex items-center", className)}>
      <Logo tone={tone} className={logoClassName} priority />
    </Link>
  );
}

/** The "J" monogram, for small round badges. */
export function Monogram({ className }: { className?: string }) {
  return <span aria-hidden className={cn("font-serif text-base font-medium italic leading-none", className)}>J</span>;
}

const GLYPHS: Record<Glyph, LucideIcon> = { cake: CakeSlice, chops: Croissant, drink: GlassWater, gift: Gift, sparkle: Sparkles };
const TYPE_GLYPH: Record<ProductType, Glyph> = { cake: "cake", small_chops: "chops", drink: "drink", other: "sparkle" };

/** The small pictogram for a category or product type. Decorative: pair it with visible text. */
export function CategoryGlyph({ glyph, type, className }: { glyph?: Glyph; type?: ProductType; className?: string }) {
  const Icon = GLYPHS[glyph ?? (type ? TYPE_GLYPH[type] : "sparkle")];
  return <Icon aria-hidden className={cn("size-[1.125rem]", className)} strokeWidth={1.75} />;
}
