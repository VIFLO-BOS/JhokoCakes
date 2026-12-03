import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/seo";
import type { SearchParams } from "@/modules/analytics/params";
import { getCategoryBySlug, getPriceRange, listCategories, listProductCards } from "@/modules/catalog";
import { isFiltered, readShopParams, toListFilters } from "@/components/shop/params";
import { ShopView } from "@/components/shop/shop-view";

/**
 * /shop/[category]: one category with the shop's search, filters and sort (ARCHITECTURE §6.1).
 *
 * Rendered for each address because the results follow the URL; the category and product reads
 * behind it are cached and invalidated by tag when staff change them. There is deliberately no
 * `generateStaticParams`: a route with static params is treated as statically generated, and one
 * that then reads `searchParams` fails at runtime in production ("changed from static to dynamic").
 */

type Props = { params: Promise<{ category: string }>; searchParams: Promise<SearchParams> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ category: slug }, query] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found", robots: { index: false } };
  const shop = readShopParams(query);
  const filtered = isFiltered(shop);
  const path = `/shop/${category.slug}`;
  return pageMetadata({
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || `Order ${category.name.toLowerCase()} online from Jhoko Cakes.`,
    // Each page of the unfiltered listing has its own address; filtered views point at the first.
    path: !filtered && shop.page > 1 ? `${path}?page=${shop.page}` : path,
    image: category.image,
    index: !filtered,
  });
}

export default async function ShopCategoryPage({ params, searchParams }: Props) {
  const [{ category: slug }, query] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const shop = readShopParams(query);
  const [categories, priceRange, page] = await Promise.all([listCategories({ activeOnly: true }), getPriceRange(category.slug), listProductCards(toListFilters(shop, category.slug))]);

  return <ShopView basePath={`/shop/${category.slug}`} category={category} categories={categories} params={shop} priceRange={priceRange} results={{ mode: "list", page }} indexable={!isFiltered(shop)} />;
}
