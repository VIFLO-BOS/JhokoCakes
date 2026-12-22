import { cn } from "@/lib/utils";
import type { ProductCardData } from "@/modules/catalog/types";
import { RevealGroup, RevealItem } from "@/components/motion/reveal";
import { SectionHeader } from "@/components/noir/section-header";
import { ProductCard } from "@/components/product/product-card";

/**
 * A titled row of product cards under the product page ("Add to your order", "Related items"),
 * headed like a home page section: tag pill, heading, then the cards rising in one after another.
 *
 * The cards are the compact size, four across at most. Fewer than four keep the width they would
 * have four across and the row is centred, as the home page centres a short row.
 */

const MAX_SHOWN = 4;

/** One card per row on a phone, two from 480px, the whole row side by side from 810px. */
const GRID = {
  1: "max-w-[19.375rem] min-[50.625rem]:grid-cols-1",
  2: "xs:grid-cols-2 min-[50.625rem]:max-w-[40.25rem]",
  3: "xs:grid-cols-2 min-[50.625rem]:max-w-[61.125rem] min-[50.625rem]:grid-cols-3",
  4: "xs:grid-cols-2 min-[50.625rem]:grid-cols-4",
} as const;

/** The photograph in a card: a quarter of the content width at most (310px), half the screen from 480px, nearly all of it on a phone. */
const CARD_SIZES = "(min-width: 1440px) 310px, (min-width: 810px) 23vw, (min-width: 480px) 46vw, 92vw";

export function ProductRow({ id, tag, heading, products }: { id: string; tag: string; heading: string; products: ProductCardData[] }) {
  const shown = products.slice(0, MAX_SHOWN);
  if (shown.length === 0) return null;
  return (
    <section aria-labelledby={id} className="container-site section-space">
      <SectionHeader id={id} tag={tag} title={heading} />
      <RevealGroup className={cn("mx-auto mt-[3.25rem] grid grid-cols-1 gap-3 xs:gap-4 min-[67.5rem]:gap-6", GRID[shown.length as 1 | 2 | 3 | 4])} delay={0.3} stagger={0.1}>
        {shown.map((product) => (
          <RevealItem key={product.id} className="flex min-w-0">
            <ProductCard product={product} headingLevel="h3" sizes={CARD_SIZES} className="w-full" />
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}
