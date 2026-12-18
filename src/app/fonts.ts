import localFont from "next/font/local";

/**
 * Typefaces are self-hosted from src/app/fonts: no request to a font service, and metric-matched
 * fallbacks so text does not shift when the fonts arrive.
 *
 * Poppins, a rounded geometric sans, sets both headings and body text (the storefront design the
 * business chose in December 2026). Static weights 400–700 from Google Fonts, Open Font License.
 */
export const poppins = localFont({
  src: [
    { path: "./fonts/poppins-400-latin.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-500-latin.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-600-latin.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-700-latin.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-poppins",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: "Arial",
});

/**
 * Extended Latin: the naira sign (₦, U+20A6) lives here. The unicode-range means browsers fetch
 * it only on pages that show such a character.
 */
export const poppinsExt = localFont({
  src: [
    { path: "./fonts/poppins-400-latin-ext.woff2", weight: "400", style: "normal" },
    { path: "./fonts/poppins-500-latin-ext.woff2", weight: "500", style: "normal" },
    { path: "./fonts/poppins-600-latin-ext.woff2", weight: "600", style: "normal" },
    { path: "./fonts/poppins-700-latin-ext.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-poppins-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

export const fontVariables = `${poppins.variable} ${poppinsExt.variable}`;
