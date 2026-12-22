import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category } from "@/modules/catalog/types";
import { CategoryGlyph } from "@/components/brand/logo";
import { GoldDot } from "@/components/noir/surface";
import { shopHref, type ShopParams } from "@/components/shop/params";
import { PillScroller } from "@/components/shop/pill-scroller";

/**
 * The shop's categories (ARCHITECTURE §17): one strip of pills in a glass bar, the same shape as
 * the navigation it sits under. It stays below the floating navigation while the listing scrolls,
 * so a customer can change category from anywhere in a long list. Links keep the search and
 * filters in force and start again from the first page.
 *
 * The bar is only as wide as its pills and never wider than the page's content: when the pills do
 * not fit (phones), they scroll sideways inside the bar and the page itself does not move.
 */

type Item = { key: string; href: string; label: string; active: boolean; glyph: Category["glyph"] | null };

function items(categories: Pick<Category, "slug" | "name" | "glyph">[], activeSlug: string | null, params: ShopParams): Item[] {
  const carried = { ...params, page: 1 };
  return [
    { key: "all", href: shopHref("/shop", carried), label: "All products", active: activeSlug === null, glyph: null },
    ...categories.map((category) => ({ key: category.slug, href: shopHref(`/shop/${category.slug}`, carried), label: category.name, active: category.slug === activeSlug, glyph: category.glyph })),
  ];
}

function Glyph({ item }: { item: Item }) {
  return item.glyph ? <CategoryGlyph glyph={item.glyph} className="size-4 shrink-0" /> : <LayoutGrid aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />;
}

/**
 * Sticks 8px under the navigation's pill: `--nav-h` is the pill's foot plus 12px.
 * The current category is marked three ways: a gold hairline with a lighter fill, a heavier label,
 * and the navigation's own marker, a small dot under the label.
 */
export function CategoryStrip({ categories, activeSlug, params, className }: { categories: Pick<Category, "slug" | "name" | "glyph">[]; activeSlug: string | null; params: ShopParams; className?: string }) {
  return (
    <nav aria-label="Shop categories" className={cn("nav-glass sticky top-[calc(var(--nav-h)-0.25rem)] z-30 mx-auto w-fit max-w-full rounded-full", className)}>
      <PillScroller activeKey={activeSlug ?? "all"} className="scroll-x scroll-p-[5px] gap-1 rounded-full p-[5px]">
        {items(categories, activeSlug, params).map((item) => (
          <li key={item.key} className="shrink-0 snap-start">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "relative inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-base tracking-[-0.02em] whitespace-nowrap transition-colors duration-200",
                item.active ? "border-hair-gold bg-noir-tile font-medium text-fg" : "border-transparent text-fg-80 hover:bg-hair-10 hover:text-fg",
              )}
            >
              <Glyph item={item} />
              {item.label}
              {item.active ? <GoldDot size={4} className="absolute bottom-1 left-1/2 -translate-x-1/2" /> : null}
            </Link>
          </li>
        ))}
      </PillScroller>
    </nav>
  );
}
