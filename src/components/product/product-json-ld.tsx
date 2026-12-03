import { breadcrumbJsonLd, productJsonLd, type SchemaAvailability } from "@/lib/seo";
import { isPurchasable } from "@/modules/catalog";
import type { Product } from "@/modules/catalog/types";
import type { RatingSummary } from "@/modules/reviews/types";
import { JsonLd } from "@/components/content/json-ld";

/** Product, Offer, AggregateRating (only with real approved reviews) and BreadcrumbList for a product page. */

function schemaAvailability(product: Product, today: string): SchemaAvailability {
  if (!isPurchasable(product, today)) return "OutOfStock";
  if (product.availability.mode === "stocked") {
    const left = product.variants.filter((variant) => variant.isActive).reduce((total, variant) => total + variant.stock, 0);
    return left <= product.availability.lowStockThreshold ? "LimitedAvailability" : "InStock";
  }
  return "MadeToOrder";
}

export function ProductJsonLd({ product, summary, today }: { product: Product; summary: RatingSummary; today: string }) {
  const path = `/product/${product.slug}`;
  const defaultVariant = product.variants.find((variant) => variant.isActive && variant.isDefault) ?? product.variants.find((variant) => variant.isActive);
  return (
    <>
      <JsonLd
        data={productJsonLd({
          name: product.name,
          description: product.seoDescription || product.shortDescription || product.description.slice(0, 500) || product.name,
          path,
          images: product.images,
          sku: defaultVariant?.sku || undefined,
          category: product.categoryName,
          offer: product.quoteOnly ? null : { minPrice: product.minPrice, maxPrice: product.maxPrice, availability: schemaAvailability(product, today) },
          rating: summary.count > 0 ? { average: summary.average, count: summary.count } : null,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Shop", path: "/shop" },
          { name: product.categoryName, path: `/shop/${product.categorySlug}` },
          { name: product.name, path },
        ])}
      />
    </>
  );
}
