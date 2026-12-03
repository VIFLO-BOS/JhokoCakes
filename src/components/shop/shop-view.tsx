import Link from "next/link";
import { SearchX, Store } from "lucide-react";
import { breadcrumbJsonLd } from "@/lib/seo";
import { pluralise } from "@/lib/utils";
import type { Category, Paginated, ProductCardData } from "@/modules/catalog/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/content/json-ld";
import { EmptyState } from "@/components/data/empty-state";
import { Pagination } from "@/components/data/pagination";
import { ProductCard, ProductGrid } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { CategoryPills, CategoryRail } from "@/components/shop/category-nav";
import { isCollectionSlug } from "@/components/shop/collections";
import { isFiltered, shopHref, type ShopParams } from "@/components/shop/params";
import { ShopNavProvider, ShopResults } from "@/components/shop/shop-nav";
import { ShopToolbar } from "@/components/shop/shop-toolbar";
import { itemListJsonLd } from "@/components/shop/structured-data";

/**
 * The shop listing, shared by /shop and /shop/[category] (ARCHITECTURE §6.1, §15.3, §17).
 * Unfiltered, /shop browses by section; any search, filter or sort shows one flat, paginated list.
 */

export type ShopSection = { category: Category; products: ProductCardData[]; total: number };
export type ShopResultsData = { mode: "sections"; sections: ShopSection[] } | { mode: "list"; page: Paginated<ProductCardData> };

type Props = {
  basePath: string;
  /** The category being shown; null on /shop. */
  category: Category | null;
  categories: Category[];
  params: ShopParams;
  /** Lowest and highest starting price in this listing, in kobo. */
  priceRange: { min: number; max: number };
  results: ShopResultsData;
  /** False for filtered views: structured data is only given for the canonical listing. */
  indexable: boolean;
};

/** Images in the grid beside the rail: 1 column, 2 from 480px, 3 from 1280px. */
const GRID_SIZES = "(min-width: 1280px) 330px, (min-width: 1024px) 36vw, (min-width: 480px) 46vw, 94vw";

function statusText(results: ShopResultsData, params: ShopParams): string {
  if (results.mode === "sections") {
    const total = results.sections.reduce((sum, section) => sum + section.total, 0);
    return `${pluralise(total, "product")} in ${pluralise(results.sections.length, "category", "categories")}`;
  }
  const { total, page, pageCount } = results.page;
  if (total === 0) return params.q ? `No products match “${params.q}”` : "No products match these filters";
  const searched = params.q ? ` for “${params.q}”` : "";
  const paging = pageCount > 1 ? ` · page ${Math.min(page, pageCount)} of ${pageCount}` : "";
  return `${pluralise(total, "product")}${searched}${paging}`;
}

export function ShopView({ basePath, category, categories, params, priceRange, results, indexable }: Props) {
  const crumbs = [
    { name: "Home", href: "/" },
    { name: "Shop", href: "/shop" },
    ...(category ? [{ name: category.name, href: `/shop/${category.slug}` }] : []),
  ];
  const shown = results.mode === "sections" ? results.sections.flatMap((section) => section.products) : results.page.items;
  const startPosition = results.mode === "list" ? (results.page.page - 1) * results.page.pageSize + 1 : 1;

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />
      {indexable && shown.length > 0 ? <JsonLd data={itemListJsonLd(shown, startPosition)} /> : null}

      <div className="container-page pt-4 pb-16 sm:pt-8 sm:pb-24">
        <Breadcrumbs items={crumbs} />

        <header className="mt-4 max-w-3xl sm:mt-6">
          <p className="text-eyebrow text-champagne-ink">{category ? "Shop" : "The menu"}</p>
          <h1 className="text-h1 mt-3 text-espresso">{category ? category.name : "Shop everything"}</h1>
          <p className="text-body-lg mt-4 max-w-[60ch] text-cocoa">
            {category
              ? category.description || `Everything in ${category.name.toLowerCase()}, made to order.`
              : "Celebration cakes, small chops and exotic drinks, made to order. Search the menu, filter by price, or browse a category."}
          </p>
          {category && isCollectionSlug(category.slug) ? (
            <Link href={`/${category.slug}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-espresso underline decoration-line-strong underline-offset-4 hover:decoration-espresso">
              The story behind our {category.name.toLowerCase()}
            </Link>
          ) : null}
        </header>

        <ShopNavProvider basePath={basePath} current={params}>
          <div className="mt-5 sm:mt-8 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-12">
            <CategoryPills categories={categories} activeSlug={category?.slug ?? null} params={params} />
            <CategoryRail categories={categories} activeSlug={category?.slug ?? null} params={params} />

            <div className="mt-4 min-w-0 lg:mt-0">
              <ShopToolbar priceRange={priceRange} searchLabel={category ? `Search ${category.name.toLowerCase()}` : "Search the menu"} />
              <ShopResults className="mt-5">
                <p role="status" className="text-sm text-cocoa break-anywhere">
                  {statusText(results, params)}
                </p>
                <div className="mt-4">{results.mode === "sections" ? <Sections sections={results.sections} params={params} /> : <List data={results.page} params={params} basePath={basePath} category={category} />}</div>
              </ShopResults>
            </div>
          </div>
        </ShopNavProvider>
      </div>
    </>
  );
}

// ─────────────────────────────── Browse by section (/shop, unfiltered) ───────────────────────────────

function Sections({ sections, params }: { sections: ShopSection[]; params: ShopParams }) {
  const visible = sections.filter((section) => section.products.length > 0);
  if (visible.length === 0) {
    return (
      <EmptyState
        icon={<Store />}
        title="The menu is being updated"
        description="There is nothing to order online at the moment. A custom order is always open."
        action={
          <Button asChild variant="secondary">
            <Link href="/custom-order">Request a custom order</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-14 sm:gap-20">
      {visible.map((section, sectionIndex) => {
        const headingId = `shop-section-${section.category.slug}`;
        const href = shopHref(`/shop/${section.category.slug}`, { ...params, page: 1 });
        return (
          <section key={section.category.id} aria-labelledby={headingId}>
            <div className="flex flex-col gap-4 border-b border-line pb-5 xs:flex-row xs:items-end xs:justify-between">
              <div className="min-w-0">
                <h2 id={headingId} className="text-h2 text-espresso">
                  {section.category.name}
                </h2>
                {section.category.description ? <p className="mt-2 max-w-[56ch] text-cocoa">{section.category.description}</p> : null}
              </div>
              <ArrowLink href={href} tone="outline" className="shrink-0 self-start xs:self-auto" aria-label={`See all ${section.total} ${section.category.name.toLowerCase()}`}>
                See all {section.total}
              </ArrowLink>
            </div>
            <ProductGrid dense className="mt-6">
              {section.products.map((product, index) => (
                <ProductCard key={product.id} product={product} sizes={GRID_SIZES} priority={sectionIndex === 0 && index === 0} />
              ))}
            </ProductGrid>
          </section>
        );
      })}
    </div>
  );
}

// ─────────────────────────────── Flat list (filtered, or one category) ───────────────────────────────

function List({ data, params, basePath, category }: { data: Paginated<ProductCardData>; params: ShopParams; basePath: string; category: Category | null }) {
  if (data.items.length === 0) {
    // Asked for a page past the end of a listing that does have products.
    if (data.total > 0) {
      return (
        <EmptyState
          icon={<SearchX />}
          title="That page is past the end of the list"
          description={`There ${data.pageCount === 1 ? "is 1 page" : `are ${data.pageCount} pages`} of results.`}
          action={
            <Button asChild variant="secondary">
              <Link href={shopHref(basePath, { ...params, page: 1 })}>Back to the first page</Link>
            </Button>
          }
        />
      );
    }
    if (!isFiltered(params)) {
      return (
        <EmptyState
          icon={<Store />}
          title={category ? `Nothing in ${category.name.toLowerCase()} right now` : "The menu is being updated"}
          description="Check back soon, browse the rest of the menu, or ask us for something made to order."
          action={
            <>
              {category ? (
                <Button asChild variant="secondary">
                  <Link href="/shop">Browse the shop</Link>
                </Button>
              ) : null}
              <Button asChild variant="secondary">
                <Link href="/custom-order">Request a custom order</Link>
              </Button>
            </>
          }
        />
      );
    }
    return (
      <EmptyState
        icon={<SearchX />}
        title="Nothing matches these filters"
        description="Try a different search, widen the price range, or turn off a “show only” filter."
        action={
          <Button asChild variant="secondary">
            <Link href={basePath} scroll={false}>
              Clear filters
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <ProductGrid dense>
        {data.items.map((product, index) => (
          <ProductCard key={product.id} product={product} sizes={GRID_SIZES} headingLevel="h2" priority={data.page === 1 && index === 0} />
        ))}
      </ProductGrid>
      <Pagination className="mt-10" page={data.page} pageCount={data.pageCount} makeHref={(page) => shopHref(basePath, { ...params, page })} />
    </>
  );
}
