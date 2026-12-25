import localFont from "next/font/local";

/**
 * The typeface is self-hosted from src/app/fonts: no request to a font service, and a
 * metric-matched fallback so text does not shift when the font arrives.
 *
 * Figtree sets everything: headings, names, prices, the wordmark and all text. It is a variable
 * font used at weights 400 to 600, SIL Open Font License. Nothing heavier than 600 is declared,
 * and globals.css turns off synthetic bold.
 *
 * Two small companions, extended Latin and the naira sign (which Figtree does not have), are
 * declared at the top of globals.css: they need a unicode-range, and next/font drops it in the
 * development server.
 */
export const figtree = localFont({
  src: "./fonts/figtree-latin.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-figtree",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const fontVariables = figtree.variable;
