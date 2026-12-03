import { absoluteUrl } from "@/lib/site";
import type { ProductCardData } from "@/modules/catalog/types";

/** A schema.org ItemList of the products shown on a listing, in the order shown. */
export function itemListJsonLd(products: Pick<ProductCardData, "slug" | "name">[], startPosition = 1) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListOrder: "https://schema.org/ItemListUnordered",
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: startPosition + index,
      url: absoluteUrl(`/product/${product.slug}`),
      name: product.name,
    })),
  };
}
