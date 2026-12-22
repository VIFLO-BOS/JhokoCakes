import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

/**
 * The picture shown when a page of the site is shared (pages with their own picture, such as a
 * product, keep theirs). The brand symbol and name on the warm black, with one glow.
 * The name is set in the image library's built-in typeface: it cannot read the site's woff2 fonts.
 */

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#0A0703",
        backgroundImage: "radial-gradient(circle at 50% 100%, rgba(233, 169, 60, 0.34), rgba(10, 7, 3, 0) 60%)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>
        <svg width="150" height="150" viewBox="0 0 32 32" fill="none">
          <path d="M19 1.5C20.6 3.9 22.2 5.4 22.2 7.4A3.2 3.2 0 1 1 15.8 7.4C15.8 5.4 17.4 3.9 19 1.5Z" fill="#EDD07A" />
          <path d="M19 14.5V22.5A6 6 0 0 1 13 28.5H10.5" stroke="#F8F5F2" strokeWidth="3.8" strokeLinecap="round" />
        </svg>
        <div style={{ display: "flex", marginLeft: 20, fontSize: 124, letterSpacing: "-0.035em", color: "#F8F5F2" }}>{SITE_NAME}</div>
      </div>
      <div style={{ display: "flex", marginTop: 28, fontSize: 36, color: "rgba(255, 255, 255, 0.6)" }}>{SITE_TAGLINE}</div>
    </div>,
    size,
  );
}
