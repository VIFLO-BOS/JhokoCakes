import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/modules/analytics/params";
import { getPriceRange, listCategories, listProductCards } from "@/modules/catalog";
import { isFiltered, readShopParams, toListFilters } from "@/components/shop/params";
import { ShopView, type ShopResultsData } from "@/components/shop/shop-view";

/**
 * /shop: the full menu (ARCHITECTURE §6.1). Rendered for each address because the results follow
 * the URL; the catalogue reads behind it are cached and invalidated when products change.
 */

/** Products shown per category when browsing by section: two full rows of the four-across grid. */
const SECTION_SIZE = 8;

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = readShopParams(await searchParams);
  return pageMetadata({
    title: "Shop",
    description: "Order cakes, small chops and drinks online. Browse the full menu, search, filter by price, and choose delivery or pickup.",
    path: "/shop",
    // Filtered, sorted and searched views point at /shop and stay out of the index (ARCHITECTURE §18).
    index: !isFiltered(params) && params.page === 1,
  });
}

export default async function ShopPage({ searchParams }: Props) {
  const params = readShopParams(await searchParams);
  const filtered = isFiltered(params);
  const categories = await listCategories({ activeOnly: true });

  const [priceRange, results] = await Promise.all([
    getPriceRange(),
    filtered
      ? listProductCards(toListFilters(params, undefined)).then((page): ShopResultsData => ({ mode: "list", page }))
      : Promise.all(
          categories.map(async (category) => {
            const page = await listProductCards({ categorySlug: category.slug, pageSize: SECTION_SIZE });
            return { category, products: page.items, total: page.total };
          }),
        ).then((sections): ShopResultsData => ({ mode: "sections", sections })),
  ]);

  return <ShopView basePath="/shop" category={null} categories={categories} params={filtered ? params : { ...params, page: 1 }} priceRange={priceRange} results={results} indexable={!filtered} />;
}
