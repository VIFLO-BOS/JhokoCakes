import Link from "next/link";
import { CakeSlice, Croissant, GlassWater, Gift, Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CategoryGlyph as Glyph, ProductType } from "@/modules/catalog/types";

/** Typographic wordmark, used until the business supplies its own logo. */
export function Logo({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <span className={cn("font-serif text-[1.375rem] font-medium leading-none tracking-[-0.02em]", tone === "dark" ? "text-espresso" : "text-ivory", className)}>
      Jhoko <span className="italic">Cakes</span>
    </span>
  );
}

export function LogoLink({ className, tone }: { className?: string; tone?: "dark" | "light" }) {
  return (
    <Link href="/" aria-label="Jhoko Cakes home" className={cn("inline-flex items-center", className)}>
      <Logo tone={tone} />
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
