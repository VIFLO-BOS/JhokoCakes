import type { Metadata } from "next";
import Link from "next/link";
import { Store } from "lucide-react";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getCategoryBySlug, listProductCards } from "@/modules/catalog";
import type { Category, ProductCardData } from "@/modules/catalog/types";
import { getContent } from "@/modules/content";
import type { CollectionContent } from "@/modules/content/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FramedMedia } from "@/components/brand/framed-media";
import { MediaImg } from "@/components/brand/media-image";
import { PricePill } from "@/components/brand/price-pill";
import { SectionHeading } from "@/components/brand/section-heading";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/content/json-ld";
import { EmptyState } from "@/components/data/empty-state";
import { ProductCard, ProductGrid } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { COLLECTION_LABELS, type CollectionSlug } from "@/components/shop/collections";
import { itemListJsonLd } from "@/components/shop/structured-data";

/**
 * Editorial landing pages for the three core collections: /cakes, /small-chops, /drinks
 * (ARCHITECTURE §6.1). Story copy and photograph from the staff-edited "collection:<slug>"
 * document, the collection's featured products, a short selection, and a way into the
 * filterable listing at /shop/<slug>. They deliberately do not repeat that listing.
 */

const FEATURED_COUNT = 3;
const MORE_COUNT = 6;

type CollectionData = {
  content: CollectionContent;
  /** Null when the category has been switched off or removed. */
  category: Category | null;
  featured: ProductCardData[];
  more: ProductCardData[];
  /** Published products in the collection. */
  total: number;
};

async function loadCollection(slug: CollectionSlug): Promise<CollectionData> {
  const [content, category] = await Promise.all([getContent(`collection:${slug}`), getCategoryBySlug(slug)]);
  if (!category) return { content, category: null, featured: [], more: [], total: 0 };

  const [picked, listing] = await Promise.all([listProductCards({ categorySlug: slug, featured: true, pageSize: FEATURED_COUNT }), listProductCards({ categorySlug: slug, pageSize: FEATURED_COUNT + MORE_COUNT })]);
  // Staff-featured products first; bestsellers stand in when none are featured.
  const featured = picked.items.length > 0 ? picked.items : (await listProductCards({ categorySlug: slug, bestseller: true, pageSize: FEATURED_COUNT })).items;
  const featuredIds = new Set(featured.map((product) => product.id));
  const more = listing.items.filter((product) => !featuredIds.has(product.id)).slice(0, MORE_COUNT);
  return { content, category, featured, more, total: listing.total };
}

export async function collectionMetadata(slug: CollectionSlug): Promise<Metadata> {
  const [content, category] = await Promise.all([getContent(`collection:${slug}`), getCategoryBySlug(slug)]);
  return pageMetadata({
    title: content.heading || category?.name || content.eyebrow || COLLECTION_LABELS[slug],
    description: content.intro || category?.description,
    path: `/${slug}`,
    image: content.image ?? category?.image ?? null,
  });
}

export async function CollectionPage({ slug }: { slug: CollectionSlug }) {
  const { content, category, featured, more, total } = await loadCollection(slug);
  const name = category?.name ?? (content.eyebrow || COLLECTION_LABELS[slug]);
  const lower = name.toLowerCase();
  const shopPath = category ? `/shop/${category.slug}` : "/shop";
  const crumbs = [
    { name: "Home", href: "/" },
    { name, href: `/${slug}` },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />
      {featured.length + more.length > 0 ? <JsonLd data={itemListJsonLd([...featured, ...more])} /> : null}

      {/* Story */}
      <section aria-labelledby="collection-heading" className="container-page pt-4 sm:pt-8">
        <Breadcrumbs items={crumbs} />
        <div className={cn("mt-6 grid items-center gap-8 sm:mt-10", content.image && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14")}>
          <div className={cn("flex flex-col", !content.image && "max-w-3xl")}>
            {content.eyebrow ? <p className="text-eyebrow text-champagne-ink">{content.eyebrow}</p> : null}
            <h1 id="collection-heading" className="text-display mt-4 text-espresso">
              {content.heading || name}
            </h1>
            {content.intro ? <p className="text-body-lg mt-5 max-w-[52ch] text-cocoa sm:mt-6">{content.intro}</p> : null}
            <div className="mt-7 flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:flex-wrap xs:items-center sm:mt-9">
              <ArrowLink href={shopPath} size="lg">
                {category ? `Shop ${lower}` : "Browse the shop"}
              </ArrowLink>
              <Button asChild variant="secondary" size="lg">
                <Link href="/custom-order">Request a custom order</Link>
              </Button>
            </div>
          </div>
          {content.image ? <FramedMedia image={content.image} ratio="landscape" sizes="(min-width: 1400px) 680px, (min-width: 1024px) 52vw, 94vw" priority className="rounded-card" /> : null}
        </div>
      </section>

      {content.highlights.length > 0 ? <Highlights highlights={content.highlights} lower={lower} /> : null}

      {total === 0 ? (
        <section aria-labelledby="collection-empty" className="container-page section-y-sm">
          <h2 id="collection-empty" className="sr-only">
            Available to order
          </h2>
          <EmptyState
            icon={<Store />}
            title={`No ${lower} to order online right now`}
            description="Check back soon, browse the rest of the menu, or ask us for something made to order."
            action={
              <>
                <Button asChild variant="secondary">
                  <Link href="/shop">Browse the shop</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/custom-order">Request a custom order</Link>
                </Button>
              </>
            }
          />
        </section>
      ) : null}

      {featured.length > 0 ? (
        <section aria-labelledby="collection-featured" className="container-page section-y">
          <SectionHeading id="collection-featured" eyebrow="Featured" heading={`Our favourite ${lower}`} />
          <ol className="mt-10 flex flex-col gap-5 sm:mt-14">
            {featured.map((product, index) => (
              <li key={product.id}>
                <FeaturedProduct product={product} flip={index % 2 === 1} />
              </li>
            ))}
          </ol>
          {more.length === 0 ? <BrowseAll href={shopPath} total={total} lower={lower} /> : null}
        </section>
      ) : null}

      {more.length > 0 ? (
        <section aria-labelledby="collection-more" className="section-y bg-ivory-deep">
          <div className="container-page">
            <SectionHeading id="collection-more" eyebrow={name} heading={featured.length > 0 ? `More ${lower} to choose from` : `Choose your ${lower}`} />
            <ProductGrid className="mt-10 sm:mt-14">
              {more.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </ProductGrid>
            <BrowseAll href={shopPath} total={total} lower={lower} />
          </div>
        </section>
      ) : null}

      <section aria-labelledby="collection-help" className="container-page section-y-sm">
        <div className="flex flex-col gap-7 rounded-card bg-blush p-6 sm:p-12 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
          <SectionHeading id="collection-help" eyebrow="Before you order" heading="Questions about ordering?" body="How far ahead to order, delivery and pickup, payment, allergens and storage: it is all in our answers to common questions." align="left" />
          <div className="flex w-full flex-col items-stretch gap-3 xs:w-auto xs:flex-row xs:flex-wrap xs:items-center lg:shrink-0 lg:flex-col lg:items-stretch">
            <ArrowLink href="/faq">Read the FAQ</ArrowLink>
            <Button asChild variant="secondary">
              <Link href="/delivery">Delivery and pickup</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/contact">Contact us</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

function Highlights({ highlights, lower }: { highlights: CollectionContent["highlights"]; lower: string }) {
  const columns = highlights.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : highlights.length === 3 ? "md:grid-cols-3" : highlights.length === 2 ? "sm:grid-cols-2" : "";
  return (
    <section aria-labelledby="collection-highlights" className="container-page section-y-sm">
      <h2 id="collection-highlights" className="sr-only">
        Good to know about our {lower}
      </h2>
      <ol className={cn("grid gap-4 sm:gap-5", columns)}>
        {highlights.map((highlight, index) => (
          <li key={`${highlight.title}-${index}`} className="flex flex-col rounded-card bg-white p-6 shadow-card sm:p-8">
            <p aria-hidden className="text-eyebrow text-champagne-ink">
              {String(index + 1).padStart(2, "0")}
            </p>
            <h3 className="text-h3 mt-3 text-espresso">{highlight.title}</h3>
            {highlight.body ? <p className="mt-2 text-cocoa">{highlight.body}</p> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

function actionLabel(product: ProductCardData): string {
  if (product.quoteOnly) return "Learn more";
  if (product.soldOut || product.availabilityMode === "unavailable") return "View details";
  return "Customise";
}

function FeaturedProduct({ product, flip }: { product: ProductCardData; flip: boolean }) {
  const image = product.images[0];
  const href = `/product/${product.slug}`;
  const status = product.soldOut ? "Sold out" : product.availabilityMode === "unavailable" ? "Unavailable" : product.badges.bestseller ? "Bestseller" : product.badges.isNew ? "New" : product.badges.limited ? "Limited" : null;
  return (
    <article className="grid overflow-hidden rounded-card bg-white p-2 shadow-card md:grid-cols-2">
      <div className={cn("media-frame relative aspect-[4/3] overflow-hidden rounded-media bg-blush md:aspect-auto md:min-h-[24rem]", flip && "md:order-2")}>
        {image ? <MediaImg image={image} sizes="(min-width: 1400px) 640px, (min-width: 768px) 46vw, 94vw" fill /> : null}
      </div>
      <div className="flex min-w-0 flex-col justify-center gap-4 p-4 sm:p-8 lg:p-12">
        {status ? <p className="text-eyebrow text-champagne-ink">{status}</p> : null}
        <h3 className="text-h2 text-espresso break-anywhere">
          <Link href={href} className="rounded-sm hover:underline hover:decoration-champagne hover:decoration-2 hover:underline-offset-4">
            {product.name}
          </Link>
        </h3>
        {product.tagline ? <p className="text-title text-cocoa">{product.tagline}</p> : null}
        {product.shortDescription ? <p className="text-body-lg max-w-[46ch] text-cocoa">{product.shortDescription}</p> : null}
        <div className="mt-2 flex flex-col items-start gap-3 2xs:flex-row 2xs:flex-wrap 2xs:items-center">
          <PricePill minPrice={product.minPrice} maxPrice={product.maxPrice} size="lg" />
          <ArrowLink href={href} size="lg" tone={actionLabel(product) === "View details" ? "outline" : "dark"} aria-label={`${actionLabel(product)}: ${product.name}`}>
            {actionLabel(product)}
          </ArrowLink>
        </div>
      </div>
    </article>
  );
}

function BrowseAll({ href, total, lower }: { href: string; total: number; lower: string }) {
  return (
    <div className="mt-10 flex flex-col items-center gap-3 text-center sm:mt-14">
      <p className="text-cocoa">
        {total === 1 ? "There is 1 product" : `There are ${total} products`} in this collection. Search, sort and filter them in the shop.
      </p>
      <ArrowLink href={href} size="lg" tone="outline">
        Browse all {lower}
      </ArrowLink>
    </div>
  );
}
