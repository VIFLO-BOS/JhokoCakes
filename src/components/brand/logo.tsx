import Link from "next/link";
import { CakeSlice, Cookie, Croissant, GlassWater, Gift, type LucideIcon } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { CategoryGlyph as Glyph, ProductType } from "@/modules/catalog/types";

/**
 * The brand mark, drawn in code: a lowercase "j" whose dot is a candle flame, beside the
 * wordmark "Jhoko Cakes" set as live text.
 *
 * `tone` says which surface it sits on: "light" is pale ink for dark surfaces, "dark" is dark
 * ink for light surfaces (admin, print). Leave it out and the mark follows the page: pale inside
 * the noir scope, dark elsewhere (the --logo-* variables in globals.css).
 *
 * Never outline it, set the whole word in gold, or add a tagline, oval, hat or ornament.
 */

type Tone = "light" | "dark";

const TONES: Record<Tone, { ink: string; soft: string; flame: string }> = {
  light: { ink: "#F8F5F2", soft: "rgb(255 255 255 / 0.6)", flame: "#EDD07A" },
  dark: { ink: "#1A1204", soft: "rgb(26 18 4 / 0.6)", flame: "#B8902C" },
};

/** Fixes the three brand colours when a tone is given; otherwise the page's variables apply. */
function toneStyle(tone: Tone | undefined): CSSProperties | undefined {
  if (!tone) return undefined;
  const { ink, soft, flame } = TONES[tone];
  return { "--logo-ink": ink, "--logo-soft": soft, "--logo-flame": flame } as CSSProperties;
}

/**
 * The candle "j" alone. The stem takes the current text colour unless a tone is given; the flame
 * is always gold. At 16px and below the flame is a plain dot, which survives where a teardrop blurs.
 */
export function BrandSymbol({ size = 28, tone, className }: { size?: number; tone?: Tone; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
      style={tone ? { ...toneStyle(tone), color: TONES[tone].ink } : undefined}
    >
      {size <= 16 ? (
        <circle cx="19" cy="7.4" r="3.2" fill="var(--logo-flame)" />
      ) : (
        <path d="M19 1.5C20.6 3.9 22.2 5.4 22.2 7.4A3.2 3.2 0 1 1 15.8 7.4C15.8 5.4 17.4 3.9 19 1.5Z" fill="var(--logo-flame)" />
      )}
      <path d="M19 14.5V22.5A6 6 0 0 1 13 28.5H10.5" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    </svg>
  );
}

type LogoSize = "sm" | "md" | "lg";

/** Wordmark size, symbol size, and how far the symbol drops so the hook's lowest point (95% down the drawing) rests on the text baseline. */
const SIZES: Record<LogoSize, { text: string; symbol: number; drop: string }> = {
  sm: { text: "text-[1.125rem]", symbol: 24, drop: "top-[1.2px]" },
  md: { text: "text-[1.375rem]", symbol: 28, drop: "top-[1.4px]" },
  lg: { text: "text-[2.25rem]", symbol: 40, drop: "top-[2px]" },
};

export interface LogoProps {
  size?: LogoSize;
  tone?: Tone;
  /** Whether "Cakes" follows "Jhoko". "responsive" (the default) shows it from 480px. */
  cakes?: boolean | "responsive";
  /** Sets the letters "ko" in gold gradient text. For the footer only. */
  gilt?: boolean;
  className?: string;
}

/**
 * The footer wordmark's last two letters run from the wordmark's white into gold, so "Jhoko" stays
 * one word. The card-title ramp (`text-gilt`) starts in gold at its first letter and would cut the
 * word in two, so the wordmark keeps its own ramp; `text-gilt` still supplies the clipping and the fallbacks.
 */
const WORDMARK_GILT: CSSProperties = { backgroundImage: "linear-gradient(100deg, rgb(255 255 255 / 0.92) 40%, #e2bc53 72%, #f6e3a1 95%)" };

/** The lockup: symbol, a small gap, wordmark. Real text, so it stays sharp and can be read aloud. */
export function Logo({ size = "md", tone, cakes = "responsive", gilt = false, className }: LogoProps) {
  const { text, symbol, drop } = SIZES[size];
  return (
    <span className={cn("inline-flex items-baseline gap-2 whitespace-nowrap font-display leading-none 2xs:gap-2.5", text, className)} style={toneStyle(tone)}>
      <BrandSymbol size={symbol} className={cn("relative text-(color:--logo-ink)", drop)} />
      <span>
        <span className="font-medium tracking-[-0.035em] text-(color:--logo-ink)">Jho{gilt ? <span className="text-gilt" style={WORDMARK_GILT}>ko</span> : "ko"}</span>
        {cakes ? <span className={cn("font-normal tracking-[-0.02em] text-(color:--logo-soft)", cakes === "responsive" && "hidden xs:inline")}> Cakes</span> : null}
      </span>
    </span>
  );
}

/** The lockup as the link to the home page. The link's name is fixed, so it reads the same at every width. */
export function LogoLink({ size, tone, className, logoClassName }: { size?: LogoSize; tone?: Tone; className?: string; logoClassName?: string }) {
  return (
    <Link href="/" aria-label="Jhoko Cakes home" className={cn("inline-flex min-h-11 items-center", className)}>
      <Logo size={size} tone={tone} className={logoClassName} />
    </Link>
  );
}

/** The symbol on its own, for small round badges. It takes the surrounding text colour. */
export function Monogram({ className }: { className?: string }) {
  return <BrandSymbol size={20} className={className} />;
}

// The stored value "sparkle" is the catch-all glyph. It is drawn as a biscuit: the site uses no sparkle icons.
const GLYPHS: Record<Glyph, LucideIcon> = { cake: CakeSlice, chops: Croissant, drink: GlassWater, gift: Gift, sparkle: Cookie };
const TYPE_GLYPH: Record<ProductType, Glyph> = { cake: "cake", small_chops: "chops", drink: "drink", other: "sparkle" };

/** The small pictogram for a category or product type. Decorative: pair it with visible text. */
export function CategoryGlyph({ glyph, type, className }: { glyph?: Glyph; type?: ProductType; className?: string }) {
  const Icon = GLYPHS[glyph ?? (type ? TYPE_GLYPH[type] : "sparkle")];
  return <Icon aria-hidden className={cn("size-[1.125rem]", className)} strokeWidth={1.75} />;
}
