/** Brand constants and URL helpers. Safe in the browser. */

export const SITE_NAME = "Jhoko Cakes";
export const SITE_TAGLINE = "Cakes, small chops and drinks, made fresh to order";
/** The description of every page that has none of its own. It makes no promise about online payment, which a shop may not have set up. */
export const SITE_DESCRIPTION = "Order cakes, small chops and drinks online. Send us your own cake idea, choose delivery or pickup and pick your date.";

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
    { label: "Drinks", href: "/drinks" },
    { label: "Custom orders", href: "/custom-order" },
  ],
  company: [
    { label: "About us", href: "/about" },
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
