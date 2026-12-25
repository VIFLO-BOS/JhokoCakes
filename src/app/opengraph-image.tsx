import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

/**
 * The picture shown when a page of the site is shared (pages with their own picture, such as a
 * product, keep theirs). The logo on the warm black, with one glow. It is drawn once, at build time.
 * The tagline is set in the image library's built-in typeface: it cannot read the site's woff2 fonts.
 */

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), "src/components/brand/assets/logo-680.png"), "base64");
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
      <img src={`data:image/png;base64,${logo}`} width={680} height={307} alt="" />
      <div style={{ display: "flex", marginTop: 28, fontSize: 36, color: "rgba(255, 255, 255, 0.6)" }}>{SITE_TAGLINE}</div>
    </div>,
    size,
  );
}
