import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/** /robots.txt (ARCHITECTURE §18): private, per-visitor and machine routes stay out of search engines. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/cart", "/checkout", "/pay", "/order-confirmation", "/track-order", "/quote", "/custom-order/request", "/newsletter", "/api"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
