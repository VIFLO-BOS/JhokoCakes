import { ImageResponse } from "next/og";

/** The home-screen icon: the candle "j" on the page's warm black. Square; iOS rounds the corners itself. */

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0A0703" }}>
      <svg width="124" height="124" viewBox="0 0 32 32" fill="none">
        <path d="M19 1.5C20.6 3.9 22.2 5.4 22.2 7.4A3.2 3.2 0 1 1 15.8 7.4C15.8 5.4 17.4 3.9 19 1.5Z" fill="#EDD07A" />
        <path d="M19 14.5V22.5A6 6 0 0 1 13 28.5H10.5" stroke="#F8F5F2" strokeWidth="3.8" strokeLinecap="round" />
      </svg>
    </div>,
    size,
  );
}
