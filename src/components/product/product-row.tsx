import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/modules/catalog/types";
import { SectionHeading } from "@/components/brand/section-heading";
import { ProductCard, ProductGrid } from "@/components/product/product-card";

/** A titled row of product cards under the product page ("Often ordered together", "You may also like"). */
export function ProductRow({ id, eyebrow, heading, products, tinted = false }: { id: string; eyebrow: string; heading: string; products: ProductCardData[]; tinted?: boolean }) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby={id} className={cn("section-y", tinted && "bg-ivory-deep")}>
      <div className="container-page">
        <SectionHeading id={id} eyebrow={eyebrow} heading={heading} />
        <ProductGrid className="mt-10 sm:mt-14">
          {products.slice(0, 3).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ProductGrid>
      </div>
    </section>
  );
}
