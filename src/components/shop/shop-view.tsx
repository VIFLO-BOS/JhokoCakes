import Link from "next/link";
import { ArrowUpRight, SearchX, Store } from "lucide-react";
import { breadcrumbJsonLd } from "@/lib/seo";
import { pluralise } from "@/lib/utils";
import type { Category, Paginated, ProductCardData } from "@/modules/catalog/types";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/content/json-ld";
import { MotionRoot, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { ProductCard, ProductGrid } from "@/components/product/product-card";
import { CategoryStrip } from "@/components/shop/category-nav";
import { isCollectionSlug } from "@/components/shop/collections";
import { isFiltered, priceRangeHint, shopHref, type ShopParams } from "@/components/shop/params";
import { ShopNavProvider, ShopResults } from "@/components/shop/shop-nav";
import { ShopPagination } from "@/components/shop/shop-pagination";
import { Notice, PageIntro, TitleGlow } from "@/components/shop/shop-parts";
import { ShopToolbar } from "@/components/shop/shop-toolbar";
import { itemListJsonLd } from "@/components/shop/structured-data";

/**
 * The shop listing, shared by /shop and /shop/[category] (ARCHITECTURE §6.1, §15.3, §17).
 * Unfiltered, /shop browses by section; any search, filter or sort shows one flat, paginated list.
 *
 * The page is built from the home page's pieces: a centred header (tag pill, heading, lead) over
 * one soft glow, the strip of categories that the home page's hero carries (here it follows the
 * listing under the navigation), then the filters and the product grid.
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

function statusText(results: ShopResultsData, params: ShopParams): string {
  if (results.mode === "sections") {
    const total = results.sections.reduce((sum, section) => sum + section.total, 0);
    return `${pluralise(total, "product")} in ${pluralise(results.sections.length, "category", "categories")}`;
  }
  const { total, page, pageCount } = results.page;
  if (total === 0) return params.q ? `No products match “${params.q}”` : "No products match these filters";
  const searched = params.q ? ` for “${params.q}”` : "";
  const paging = pageCount > 1 ? `, page ${Math.min(page, pageCount)} of ${pageCount}` : "";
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
  const hint = priceRangeHint(priceRange);

  return (
    <MotionRoot>
      <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />
      {indexable && shown.length > 0 ? <JsonLd data={itemListJsonLd(shown, startPosition)} /> : null}

      <div className="relative">
        <TitleGlow />
        <div className="relative container-site pt-2 pb-8 min-[50.625rem]:pt-4">
          <Breadcrumbs items={crumbs} className="[&>ol]:justify-center" />

          <PageIntro
            className="mt-6 min-[50.625rem]:mt-10"
            tag={category ? "Shop" : "The menu"}
            title={category ? category.name : "Shop everything"}
            lead={category ? category.description || `Everything on the menu in ${category.name.toLowerCase()}.` : "Cakes, small chops and drinks, made to order. Search the menu, filter by price, or browse a category."}
          >
            {category && isCollectionSlug(category.slug) ? (
              <Link href={`/${category.slug}`} className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-[4px] font-medium text-fg-80 transition-colors duration-200 hover:text-gold-bright">
                More about our {category.name.toLowerCase()}
                <ArrowUpRight aria-hidden="true" focusable="false" strokeWidth={1.5} className="size-4 shrink-0 text-gold-bright" />
              </Link>
            ) : null}
          </PageIntro>

          <ShopNavProvider basePath={basePath} current={params}>
            {/* The strip's sticky range is this block: it follows the filters and the whole listing. */}
            <div className="mt-10 min-[50.625rem]:mt-12">
              <CategoryStrip categories={categories} activeSlug={category?.slug ?? null} params={params} />

              <div className="mt-8 min-[50.625rem]:mt-10">
                <ShopToolbar priceRange={priceRange} searchLabel={category ? `Search ${category.name.toLowerCase()}` : "Search the menu"} />
              </div>

              <ShopResults className="mt-8">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-8 gap-y-1 text-fg-60">
                  <p role="status" className="min-w-0 break-anywhere">
                    {statusText(results, params)}
                  </p>
                  {/* On a phone this line is in the sort and price sheet, beside the fields it explains. */}
                  {hint ? <p className="hidden min-w-0 min-[50.625rem]:block">{hint}</p> : null}
                </div>
                <div className="mt-6">{results.mode === "sections" ? <Sections sections={results.sections} params={params} /> : <List data={results.page} params={params} basePath={basePath} category={category} />}</div>
              </ShopResults>
            </div>
          </ShopNavProvider>
        </div>
      </div>
    </MotionRoot>
  );
}

/** The cards of one grid, rising in one after another. The wrapper has no box of its own, so each card is an item of the grid around it. */
function Cards({ products, headingLevel, priorityFirst }: { products: ProductCardData[]; headingLevel: "h2" | "h3"; priorityFirst: boolean }) {
  return (
    <RevealGroup className="contents">
      {products.map((product, index) => (
        <RevealItem key={product.id} className="flex min-w-0">
          <ProductCard product={product} headingLevel={headingLevel} priority={priorityFirst && index === 0} className="w-full" />
        </RevealItem>
      ))}
    </RevealGroup>
  );
}

// ─────────────────────────────── Browse by section (/shop, unfiltered) ───────────────────────────────

function Sections({ sections, params }: { sections: ShopSection[]; params: ShopParams }) {
  const visible = sections.filter((section) => section.products.length > 0);
  if (visible.length === 0) {
    return (
      <Notice icon={<Store />} title="Nothing to order online right now" description="The menu has no products at the moment. You can still send us a custom order request.">
        <PillLink href="/custom-order" variant="outline">
          Request a custom order
        </PillLink>
      </Notice>
    );
  }

  return (
    <div className="flex flex-col gap-20 min-[50.625rem]:gap-28">
      {visible.map((section, sectionIndex) => {
        const headingId = `shop-section-${section.category.slug}`;
        const href = shopHref(`/shop/${section.category.slug}`, { ...params, page: 1 });
        const lower = section.category.name.toLowerCase();
        return (
          <section key={section.category.id} aria-labelledby={headingId} className={sectionIndex === 0 ? "pt-4 min-[50.625rem]:pt-6" : undefined}>
            {/* The home page's split header: heading and lead at the left, the action at the far right level with the lead, then the long fading rule. */}
            <div className="flex min-w-0 flex-col gap-6 xs:flex-row xs:items-end xs:justify-between">
              <div className="min-w-0">
                <h2 id={headingId} className="text-panel text-fg">
                  {section.category.name}
                </h2>
                {section.category.description ? <p className="mt-3 max-w-[36.5rem] text-lead text-fg-60">{section.category.description}</p> : null}
              </div>
              <PillLink href={href} variant="ghost" arrow className="shrink-0" aria-label={`See all ${section.total} ${lower}`}>
                {`See all ${section.total}`}
              </PillLink>
            </div>
            <div aria-hidden="true" className="rule-fade mt-8" />
            <ProductGrid className="mt-8">
              <Cards products={section.products} headingLevel="h3" priorityFirst={sectionIndex === 0} />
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
        <Notice icon={<SearchX />} title="That page is past the end of the list" description={`There ${data.pageCount === 1 ? "is 1 page" : `are ${data.pageCount} pages`} of results.`}>
          <PillLink href={shopHref(basePath, { ...params, page: 1 })} variant="outline">
            Back to the first page
          </PillLink>
        </Notice>
      );
    }
    if (!isFiltered(params)) {
      return (
        <Notice
          icon={<Store />}
          title={category ? `No ${category.name.toLowerCase()} to order online right now` : "Nothing to order online right now"}
          description={category ? "This part of the menu has no products at the moment. You can look at the rest of the menu or send us a custom order request." : "The menu has no products at the moment. You can still send us a custom order request."}
        >
          {category ? (
            <PillLink href="/shop" variant="outline">
              See the full menu
            </PillLink>
          ) : null}
          <PillLink href="/custom-order" variant={category ? "ghost" : "outline"}>
            Request a custom order
          </PillLink>
        </Notice>
      );
    }
    return (
      <Notice
        icon={<SearchX />}
        title={params.q ? `No products match “${params.q}”` : "No products match these filters"}
        description="Try a different search, widen the price range, or turn off one of the “show only” filters."
      >
        <PillLink href={basePath} scroll={false} variant="outline">
          Clear search and filters
        </PillLink>
      </Notice>
    );
  }

  return (
    <>
      <ProductGrid>
        <Cards products={data.items} headingLevel="h2" priorityFirst={data.page === 1} />
      </ProductGrid>
      <ShopPagination className="mt-12" page={data.page} pageCount={data.pageCount} makeHref={(page) => shopHref(basePath, { ...params, page })} />
    </>
  );
}
