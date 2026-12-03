/** Brand constants and URL helpers. Safe in the browser. */

export const SITE_NAME = "Jhoko Cakes";
export const SITE_TAGLINE = "Made to Delight. Crafted to Celebrate.";
export const SITE_DESCRIPTION =
  "Celebration cakes, small chops and exotic drinks, handcrafted to order. Design a custom cake, schedule delivery or pickup, and pay securely online.";

/** The public address of the site, without a trailing slash. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Absolute URL for a site path: absoluteUrl("/product/red-velvet"). */
export function absoluteUrl(path = "/"): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Primary navigation, shared by the header, mobile menu and footer. */
export const MAIN_NAV = [
  { label: "Shop", href: "/shop" },
  { label: "Cakes", href: "/cakes" },
  { label: "Small chops", href: "/small-chops" },
  { label: "Drinks", href: "/drinks" },
  { label: "Custom orders", href: "/custom-order" },
  { label: "Gallery", href: "/gallery" },
  { label: "About", href: "/about" },
] as const;

export const FOOTER_NAV = {
  shop: [
    { label: "All products", href: "/shop" },
    { label: "Cakes", href: "/cakes" },
    { label: "Small chops", href: "/small-chops" },
    { label: "Exotic drinks", href: "/drinks" },
    { label: "Custom orders", href: "/custom-order" },
  ],
  company: [
    { label: "Our story", href: "/about" },
    { label: "Gallery", href: "/gallery" },
    { label: "Contact", href: "/contact" },
    { label: "FAQ", href: "/faq" },
  ],
  help: [
    { label: "Track an order", href: "/track-order" },
    { label: "Delivery and pickup", href: "/delivery" },
    { label: "Privacy policy", href: "/privacy" },
    { label: "Terms of service", href: "/terms" },
  ],
} as const;
