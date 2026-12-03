import localFont from "next/font/local";

/**
 * Typefaces are self-hosted from src/app/fonts (ARCHITECTURE §16.2): no request to a font
 * service, and metric-matched fallbacks so text does not shift when the fonts arrive.
 */

/** Headings. Variable weight 300–700 with automatic optical sizing. */
export const fraunces = localFont({
  src: [
    { path: "./fonts/fraunces-normal-latin.woff2", weight: "300 700", style: "normal" },
    { path: "./fonts/fraunces-italic-latin.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-fraunces",
  display: "swap",
  fallback: ["Iowan Old Style", "Palatino Linotype", "Georgia", "serif"],
  adjustFontFallback: "Times New Roman",
});

/** Body and interface text. */
export const instrument = localFont({
  src: [{ path: "./fonts/instrument-sans-normal-latin.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-instrument",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: "Arial",
});

/**
 * Extended Latin for the body face: the naira sign (₦, U+20A6) lives here.
 * The unicode-range means browsers fetch it only on pages that show such a character.
 */
export const instrumentExt = localFont({
  src: [{ path: "./fonts/instrument-sans-normal-latin-ext.woff2", weight: "400 700", style: "normal" }],
  variable: "--font-instrument-ext",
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

export const fontVariables = `${fraunces.variable} ${instrument.variable} ${instrumentExt.variable}`;
