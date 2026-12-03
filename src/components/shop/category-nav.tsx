import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category } from "@/modules/catalog/types";
import { CategoryGlyph } from "@/components/brand/logo";
import { shopHref, type ShopParams } from "@/components/shop/params";
import { PillScroller } from "@/components/shop/pill-scroller";

/**
 * The shop's categories (ARCHITECTURE §17): a sticky, sideways-scrolling row of pills under the
 * navigation on small screens, and a sticky left rail from `lg` up. Links keep the search and
 * filters in force and start again from the first page.
 */

type Item = { key: string; href: string; label: string; active: boolean; glyph: Category["glyph"] | null };

function items(categories: Pick<Category, "slug" | "name" | "glyph">[], activeSlug: string | null, params: ShopParams): Item[] {
  const carried = { ...params, page: 1 };
  return [
    { key: "all", href: shopHref("/shop", carried), label: "All products", active: activeSlug === null, glyph: null },
    ...categories.map((category) => ({ key: category.slug, href: shopHref(`/shop/${category.slug}`, carried), label: category.name, active: category.slug === activeSlug, glyph: category.glyph })),
  ];
}

function Glyph({ item, className }: { item: Item; className?: string }) {
  return item.glyph ? <CategoryGlyph glyph={item.glyph} className={className} /> : <LayoutGrid aria-hidden className={cn("size-[1.125rem]", className)} strokeWidth={1.75} />;
}

/** Pills for screens below `lg`. Full-bleed so the row can scroll edge to edge. */
export function CategoryPills({ categories, activeSlug, params }: { categories: Pick<Category, "slug" | "name" | "glyph">[]; activeSlug: string | null; params: ShopParams }) {
  return (
    <nav aria-label="Shop categories" className="sticky top-[4.25rem] z-20 -mx-[clamp(0.75rem,4vw,2.5rem)] border-b border-line bg-ivory lg:hidden">
      <PillScroller activeKey={activeSlug ?? "all"} className="scroll-x gap-2 px-[clamp(0.75rem,4vw,2.5rem)] py-2.5">
        {items(categories, activeSlug, params).map((item) => (
          <li key={item.key} className="shrink-0 snap-start">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[0.9375rem] font-medium transition-colors duration-150 ease-brand",
                item.active ? "border-deep bg-deep text-ivory" : "border-line-strong bg-white text-espresso hover:border-espresso",
              )}
            >
              <Glyph item={item} className="size-4" />
              {item.label}
            </Link>
          </li>
        ))}
      </PillScroller>
    </nav>
  );
}

/** The left rail from `lg` up. */
export function CategoryRail({ categories, activeSlug, params }: { categories: Pick<Category, "slug" | "name" | "glyph">[]; activeSlug: string | null; params: ShopParams }) {
  return (
    <nav aria-label="Shop categories" className="sticky top-24 hidden self-start lg:block">
      <p className="text-eyebrow mb-3 px-3 text-champagne-ink">Categories</p>
      <ul className="flex flex-col gap-1">
        {items(categories, activeSlug, params).map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-control px-3 py-2 text-[0.9375rem] font-medium transition-colors duration-150 ease-brand",
                item.active ? "bg-white text-espresso shadow-card" : "text-cocoa hover:bg-ivory-deep hover:text-espresso",
              )}
            >
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", item.active ? "bg-blush text-espresso" : "bg-ivory-deep")}>
                <Glyph item={item} className="size-4" />
              </span>
              <span className="min-w-0 break-anywhere">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
