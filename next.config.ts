import type { NextConfig } from "next";

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || "";

/**
 * Content security policy. Payments use Paystack's hosted page by redirect, so no third-party
 * script runs on our pages. Next.js needs inline scripts for hydration data; they are allowed,
 * as are inline styles (used by animation and image placeholders).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://res.cloudinary.com`,
  "font-src 'self' data:",
  `connect-src 'self' https://api.cloudinary.com${process.env.NODE_ENV === "production" ? "" : " ws: http://localhost:*"}`,
  "frame-ancestors 'none'",
  "form-action 'self' https://checkout.paystack.com http://localhost:*",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const config: NextConfig = {
  // Lets several dev servers or builds run side by side without sharing a build folder.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: false,
  images: {
    // Images are resized by Cloudinary (or the local media route in development), not by Next.js:
    // <MediaImg> passes its own loader. These sizes define the widths it requests.
    deviceSizes: [250, 320, 420, 640, 768, 1024, 1280, 1536, 1920],
    imageSizes: [64, 96, 160, 240],
  },
  env: {
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: cloudName,
  },
  serverExternalPackages: ["mongodb", "@prisma/client", "sharp"],
  // The media route reads the sample photographs by a computed path, which file tracing cannot
  // follow; without this they are missing from the deployed function.
  outputFileTracingIncludes: {
    "/media/**": ["./seed-assets/images/**/*"],
  },
  experimental: {
    serverActions: { bodySizeLimit: "1mb" },
    optimizePackageImports: ["lucide-react", "recharts", "framer-motion"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // The hero's film. Its name changes when the film does, so browsers may keep it.
        source: "/hero/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/(admin|account|checkout|cart|pay|quote|track-order|order-confirmation)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/menu", destination: "/shop", permanent: true },
      { source: "/products/:slug", destination: "/product/:slug", permanent: true },
    ];
  },
};

export default config;
