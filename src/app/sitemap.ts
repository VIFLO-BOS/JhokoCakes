import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { listCategories, listProductSlugs } from "@/modules/catalog";
import { COLLECTION_SLUGS } from "@/components/shop/collections";

/**
 * /sitemap.xml (ARCHITECTURE §18): public pages, categories and every published product.
 * Regenerated at least hourly. Pages without a stored change date carry none rather than an invented one.
 */
export const revalidate = 3600;

const PAGES = ["/", "/shop", ...COLLECTION_SLUGS.map((slug) => `/${slug}`), "/custom-order", "/about", "/gallery", "/contact", "/faq", "/delivery", "/privacy", "/terms"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([listCategories({ activeOnly: true }), listProductSlugs()]);
  return [
    ...PAGES.map((path) => ({ url: absoluteUrl(path) })),
    ...categories.map((category) => ({ url: absoluteUrl(`/shop/${category.slug}`), lastModified: category.updatedAt })),
    ...products.map((product) => ({ url: absoluteUrl(`/product/${product.slug}`), lastModified: product.updatedAt })),
  ];
}
