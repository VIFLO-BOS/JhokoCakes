import Image from "next/image";
import Link from "next/link";
import { CakeSlice, Croissant, GlassWater, Gift, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CategoryGlyph as Glyph, ProductType } from "@/modules/catalog/types";

/**
 * The business's logo: "Jhoko, cakes & more" in gold script inside an oval, with a chef's hat.
 * `dark` is the rich-gold version for light backgrounds; `light` is the bright gold made for dark
 * ones (the original artwork is gold on black). Size it with a height class: the width follows.
 * Files: public/brand/jhoko-logo.png and jhoko-logo-gold.png.
 */
export function Logo({ className, tone = "dark", priority = false }: { className?: string; tone?: "dark" | "light"; priority?: boolean }) {
  return (
    <Image
      src={tone === "dark" ? "/brand/jhoko-logo.png" : "/brand/jhoko-logo-gold.png"}
      alt="Jhoko Cakes & more"
      width={280}
      height={266}
      priority={priority}
      // Served as the PNG itself: compression blurs the fine gold strokes.
      unoptimized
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
