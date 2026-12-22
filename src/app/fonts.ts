import localFont from "next/font/local";

/**
 * Typefaces are self-hosted from src/app/fonts: no request to a font service, and metric-matched
 * fallbacks so text does not shift when the fonts arrive.
 *
 * Inter Tight sets display type (headings, product names, prices, the wordmark) and Bricolage
 * Grotesque sets everything else. Both are variable fonts covering weights 400 to 600, SIL Open
 * Font License. Nothing heavier than 600 exists, and globals.css turns off synthetic bold.
 */

/**
 * Extended Latin: the naira sign (₦, U+20A6) lives in the "-ext" files. The unicode-range means
 * browsers fetch them only on pages that show such a character. In the font stacks (globals.css)
 * the "-ext" family is listed BEFORE its main family: the range stops it from being used for
 * ordinary letters, and being first stops a system font from drawing the naira sign instead.
 * (next/font needs literal values, so the range is written out twice below.)
 */
export const interTight = localFont({
  src: "./fonts/inter-tight-latin.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-inter-tight",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const interTightExt = localFont({
  src: "./fonts/inter-tight-latin-ext.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-inter-tight-ext",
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

export const bricolage = localFont({
  src: "./fonts/bricolage-grotesque-latin.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-bricolage",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const bricolageExt = localFont({
  src: "./fonts/bricolage-grotesque-latin-ext.woff2",
  weight: "400 600",
  style: "normal",
  variable: "--font-bricolage-ext",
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

export const fontVariables = `${interTight.variable} ${interTightExt.variable} ${bricolage.variable} ${bricolageExt.variable}`;
