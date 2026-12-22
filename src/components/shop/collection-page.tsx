import type { Metadata } from "next";
import { Store } from "lucide-react";
import { breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { getCategoryBySlug, listProductCards } from "@/modules/catalog";
import type { Category, ProductCardData } from "@/modules/catalog/types";
import { getContent } from "@/modules/content";
import type { CollectionContent } from "@/modules/content/types";
import { MediaImg } from "@/components/brand/media-image";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { JsonLd } from "@/components/content/json-ld";
import { MotionRoot, Reveal, RevealGroup, RevealItem } from "@/components/motion/reveal";
import { PillLink } from "@/components/noir/pill-button";
import { SectionHeader } from "@/components/noir/section-header";
import { GlowCard } from "@/components/noir/surface";
import { ProductCard, ProductGrid } from "@/components/product/product-card";
import { COLLECTION_LABELS, type CollectionSlug } from "@/components/shop/collections";
import { Notice, PageIntro, TitleGlow } from "@/components/shop/shop-parts";
import { itemListJsonLd } from "@/components/shop/structured-data";

/**
 * Editorial landing pages for the three core collections: /cakes, /small-chops, /drinks
 * (ARCHITECTURE §6.1). Story copy and photograph from the staff-edited "collection:<slug>"
 * document, the collection's featured products, a short selection, and a way into the
 * filterable listing at /shop/<slug>. They deliberately do not repeat that listing.
 *
 * Each part is one of the home page's: the header (tag pill, heading, lead, buttons) beside a
 * photograph, glow cards for the notes, the best sellers row of three large cards for the featured
 * products, the product grid, and a closing panel.
 */

const FEATURED_COUNT = 3;
const MORE_COUNT = 6;

/** The photograph in a large card is the card's width less its padding. Three across from 810px; below that the stacked card is at most 500px wide. */
const FEATURED_SIZES = "(min-width: 1440px) 366px, (min-width: 810px) 30vw, (min-width: 540px) 500px, 92vw";
/** As the home page's best sellers row: stacked in a centred column below 810px; one or two cards keep the width they would have three across. */
const FEATURED_GRID = {
  1: "min-[50.625rem]:max-w-[26.875rem] min-[50.625rem]:grid-cols-1",
  2: "min-[50.625rem]:max-w-[54.375rem] min-[50.625rem]:grid-cols-2",
  3: "min-[50.625rem]:max-w-none min-[50.625rem]:grid-cols-3",
} as const;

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
  const shownFeatured = featured.slice(0, FEATURED_COUNT);

  return (
    <MotionRoot>
      <JsonLd data={breadcrumbJsonLd(crumbs.map((crumb) => ({ name: crumb.name, path: crumb.href })))} />
      {featured.length + more.length > 0 ? <JsonLd data={itemListJsonLd([...featured, ...more])} /> : null}

      {/* Story. With a photograph the header moves to the left of it from 810px; on a phone, and without one, it is centred as the home page's is. */}
      <section aria-labelledby="collection-heading" className="relative">
        <TitleGlow className={content.image ? "min-[50.625rem]:left-[28%]" : undefined} />
        <div className="relative container-site pt-2 min-[50.625rem]:pt-4">
          <Breadcrumbs items={crumbs} className={cn("[&>ol]:justify-center", content.image && "min-[50.625rem]:[&>ol]:justify-start")} />
          <div className={cn("mt-8 grid items-center gap-12 min-[50.625rem]:mt-12", content.image && "min-[50.625rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] min-[50.625rem]:gap-10 lg:gap-16")}>
            <PageIntro id="collection-heading" tag={content.eyebrow || undefined} title={content.heading || name} lead={content.intro || undefined} className={content.image ? "min-[50.625rem]:items-start min-[50.625rem]:text-left" : undefined}>
              <Reveal onLoad y={30} delay={0.3} className={cn("mt-10 flex w-full flex-col gap-3 xs:w-auto xs:flex-row xs:flex-wrap xs:justify-center", content.image && "min-[50.625rem]:justify-start")}>
                <PillLink href={shopPath}>{category ? `Shop ${lower}` : "See the full menu"}</PillLink>
                <PillLink href="/custom-order" variant="outline">
                  Request a custom order
                </PillLink>
              </Reveal>
            </PageIntro>
            {content.image ? (
              <Reveal onLoad y={30} delay={0.2} className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl border border-hair-10 bg-noir-sunken">
                <MediaImg image={content.image} fill priority sizes="(min-width: 1440px) 660px, (min-width: 810px) 50vw, 94vw" />
              </Reveal>
            ) : null}
          </div>
        </div>
      </section>

      {content.highlights.length > 0 ? <Highlights highlights={content.highlights} lower={lower} /> : null}

      {total === 0 ? (
        <section aria-labelledby="collection-empty" className="container-site pt-20 min-[50.625rem]:pt-28">
          <h2 id="collection-empty" className="sr-only">
            Available to order
          </h2>
          <Notice icon={<Store />} headingLevel="h3" title={`No ${lower} to order online right now`} description="This part of the menu has no products at the moment. You can look at the rest of the menu or send us a custom order request.">
            <PillLink href="/shop" variant="ghost">
              See the full menu
            </PillLink>
          </Notice>
        </section>
      ) : null}

      {shownFeatured.length > 0 ? (
        <section aria-labelledby="collection-featured" className="container-site section-space">
          <SectionHeader id="collection-featured" tag="Picked by our team" title={`Featured ${lower}`} />
          <RevealGroup className={cn("mx-auto mt-[3.25rem] grid max-w-[31.25rem] grid-cols-1 gap-2.5", FEATURED_GRID[shownFeatured.length as 1 | 2 | 3])} delay={0.3} stagger={0.1}>
            {shownFeatured.map((product) => (
              <RevealItem key={product.id} className="flex min-w-0">
                <ProductCard product={product} size="large" headingLevel="h3" sizes={FEATURED_SIZES} className="w-full" />
              </RevealItem>
            ))}
          </RevealGroup>
          {more.length === 0 ? <BrowseAll href={shopPath} total={total} lower={lower} /> : null}
        </section>
      ) : null}

      {more.length > 0 ? (
        <section aria-labelledby="collection-more" className="container-site section-space">
          <SectionHeader id="collection-more" tag={name} title={featured.length > 0 ? `More ${lower} to choose from` : `Choose your ${lower}`} />
          <ProductGrid className="mt-[3.25rem]">
            <RevealGroup className="contents">
              {more.map((product) => (
                <RevealItem key={product.id} className="flex min-w-0">
                  <ProductCard product={product} headingLevel="h3" className="w-full" />
                </RevealItem>
              ))}
            </RevealGroup>
          </ProductGrid>
          <BrowseAll href={shopPath} total={total} lower={lower} />
        </section>
      ) : null}

      <section aria-labelledby="collection-help" className="container-site section-space pb-8">
        <Reveal>
          <GlowCard glow="foot" className="flex min-w-0 flex-col gap-10 px-5 py-10 2xs:px-6 sm:p-10 lg:flex-row lg:items-end lg:justify-between lg:gap-12 lg:p-14">
            <SectionHeader
              id="collection-help"
              align="left"
              size="panel"
              tag="Before you order"
              title="Questions about ordering"
              lead="How far ahead to order, delivery and pickup, payment, allergens and storage are all covered in our answers to common questions."
            />
            <div className="flex w-full flex-col gap-3 xs:w-auto xs:flex-row xs:flex-wrap lg:shrink-0 lg:flex-col lg:items-stretch">
              <PillLink href="/faq" variant="outline" arrow className="lg:w-full">
                Read the answers
              </PillLink>
              <PillLink href="/delivery" variant="ghost" className="lg:w-full">
                Delivery and pickup
              </PillLink>
              <PillLink href="/contact" variant="ghost" className="lg:w-full">
                Contact us
              </PillLink>
            </div>
          </GlowCard>
        </Reveal>
      </section>
    </MotionRoot>
  );
}

/** Staff notes about the collection, as the home page's glow cards: a title, a short rule, a paragraph. */
function Highlights({ highlights, lower }: { highlights: CollectionContent["highlights"]; lower: string }) {
  const columns = highlights.length === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : highlights.length === 3 ? "min-[50.625rem]:grid-cols-3" : highlights.length === 2 ? "sm:grid-cols-2" : "";
  return (
    <section aria-labelledby="collection-highlights" className="container-site pt-20 min-[50.625rem]:pt-28">
      <h2 id="collection-highlights" className="sr-only">
        Good to know about our {lower}
      </h2>
      <RevealGroup as="ul" className={cn("grid grid-cols-1 gap-2.5", columns)} delay={0.3} stagger={0.1}>
        {highlights.map((highlight, index) => (
          <RevealItem as="li" key={`${highlight.title}-${index}`} className="flex min-w-0">
            <GlowCard glow="foot" className="flex w-full min-w-0 flex-col px-6 py-8">
              <h3 className="text-item-title text-fg">{highlight.title}</h3>
              {highlight.body ? (
                <>
                  <span aria-hidden="true" className="rule-fade-start mt-6 block" />
                  <p className="mt-6 text-fg-60">{highlight.body}</p>
                </>
              ) : null}
            </GlowCard>
          </RevealItem>
        ))}
      </RevealGroup>
    </section>
  );
}

/** The real size of the collection, and the way into its full, filterable listing. */
function BrowseAll({ href, total, lower }: { href: string; total: number; lower: string }) {
  return (
    <Reveal y={30} className="mt-12 flex flex-col items-center gap-6 text-center">
      <p className="max-w-[36.5rem] text-fg-60">{total === 1 ? "There is 1 product" : `There are ${total} products`} in this collection. Search, sort and filter them in the shop.</p>
      <PillLink href={href} variant="ghost" arrow>
        {`See all ${lower}`}
      </PillLink>
    </Reveal>
  );
}
