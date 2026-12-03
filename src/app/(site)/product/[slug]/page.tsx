import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { dateKeyAt } from "@/lib/dates";
import { pageMetadata } from "@/lib/seo";
import { getBoughtTogether, getProductBySlug, getRelatedProducts } from "@/modules/catalog";
import { getProductReviews } from "@/modules/reviews";
import { ProductView } from "@/components/product/product-view";

/** Served from cache and the same for every visitor: per-visitor state loads in the browser. */
export const revalidate = 3600;

/** Pages are rendered on their first visit, then cached. */
export function generateStaticParams(): { slug: string }[] {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await getProductBySlug(slug);
  if (!found) return { title: "Product not found", robots: { index: false } };
  const { product } = found;
  return pageMetadata({
    title: product.seoTitle || product.name,
    description: product.seoDescription || product.shortDescription || product.description || product.tagline,
    path: `/product/${product.slug}`,
    image: product.images[0] ?? null,
  });
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const found = await getProductBySlug(slug);
  if (!found) notFound();
  if (found.redirectedFrom) permanentRedirect(`/product/${found.product.slug}`);
  const { product } = found;

  const [{ reviews, summary }, related, boughtTogether] = await Promise.all([getProductReviews(product.id), getRelatedProducts(product.id, 4), getBoughtTogether(product)]);

  return <ProductView product={product} today={dateKeyAt(new Date())} reviews={reviews} summary={summary} related={related} boughtTogether={boughtTogether} />;
}
