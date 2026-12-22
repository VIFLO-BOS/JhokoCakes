import Link from "next/link";
import type { Product, ProductCardData } from "@/modules/catalog/types";
import type { RatingSummary, Review } from "@/modules/reviews/types";
import { Paragraphs } from "@/components/data/markdown";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
import { MotionRoot, Reveal } from "@/components/motion/reveal";
import { GoldDot } from "@/components/noir/surface";
import { TagPill } from "@/components/noir/tag-pill";
import { BuyAvailability, BuyPrice, WishlistButton } from "@/components/product/buy-parts";
import { ProductBuyProvider } from "@/components/product/buy-context";
import { ProductConfigurator } from "@/components/product/product-configurator";
import { ProductDetails } from "@/components/product/product-details";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductJsonLd } from "@/components/product/product-json-ld";
import { ProductReviews } from "@/components/product/product-reviews";
import { ProductRow } from "@/components/product/product-row";
import { QuoteOnlyPanel } from "@/components/product/quote-only-panel";
import { RatingStars } from "@/components/product/rating-stars";
import { pluralise } from "@/lib/utils";

/**
 * The product page (ARCHITECTURE §6.1, §17). Everything here is the same for every visitor and is
 * served from cache; what depends on the visitor (configuration, live stock, wishlist, cart edit)
 * lives in `ProductBuyProvider` and completes in the browser.
 *
 * From 810px (where the home page leaves its phone layout) the page is two columns and the
 * gallery stays in view while the (usually taller) details column scrolls; below that the gallery
 * comes first and the add-to-cart bar is fixed to the bottom of the screen.
 *
 * The gallery and the header rise in as the page opens. The configurator does not: it holds the
 * fixed bar, which must never sit inside a moving block, and form controls are not animated.
 */

type Props = {
  product: Product;
  today: string;
  reviews: Review[];
  summary: RatingSummary;
  related: ProductCardData[];
  boughtTogether: ProductCardData[];
};

function badgesFor(product: Product): string[] {
  const labels: string[] = [];
  if (product.badges.bestseller) labels.push("Best seller");
  if (product.badges.isNew) labels.push("New");
  if (product.badges.limited) labels.push("Limited");
  return labels;
}

/** The name: the home page's heading face. A phone gets the section heading's size; beside the gallery it steps 32, 38 and 48px as a panel heading does. */
const NAME = "text-section min-w-0 text-fg min-[50.625rem]:text-[2rem] min-[67.5rem]:text-[2.375rem] min-[90rem]:text-[3rem]";

export function ProductView({ product, today, reviews, summary, related, boughtTogether }: Props) {
  const description = product.description || product.shortDescription;
  const badges = badgesFor(product);
  const togetherIds = new Set(boughtTogether.map((card) => card.id));
  const alsoLike = related.filter((card) => !togetherIds.has(card.id) && card.id !== product.id);

  return (
    <MotionRoot>
      <ProductBuyProvider product={product} today={today}>
        <div className="container-site pt-4 min-[50.625rem]:pt-8">
          <Breadcrumbs
            items={[
              { name: "Home", href: "/" },
              { name: "Shop", href: "/shop" },
              { name: product.categoryName, href: `/shop/${product.categorySlug}` },
              { name: product.name, href: `/product/${product.slug}` },
            ]}
          />

          <div className="mt-4 grid min-w-0 gap-8 min-[50.625rem]:mt-6 min-[50.625rem]:grid-cols-2 min-[50.625rem]:gap-8 min-[67.5rem]:gap-12 min-[90rem]:gap-14">
            <div className="min-w-0 min-[50.625rem]:sticky min-[50.625rem]:top-[calc(var(--nav-h)+1rem)] min-[50.625rem]:self-start">
              <Reveal onLoad delay={0} y={30}>
                <ProductGallery images={product.images} name={product.name} type={product.type} />
              </Reveal>
            </div>

            <div className="flex min-w-0 flex-col gap-8">
              <Reveal onLoad delay={0.1} y={30} className="flex min-w-0 flex-col gap-6">
                <header className="flex min-w-0 flex-col">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Link href={`/shop/${product.categorySlug}`} className="group/tag inline-flex max-w-full rounded-full">
                        <TagPill className="transition-colors duration-200 group-hover/tag:border-hair-gold group-hover/tag:text-fg">{product.categoryName}</TagPill>
                      </Link>
                      {badges.map((label) => (
                        <span key={label} className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-hair-gold px-3 text-sm leading-[1.3] font-medium tracking-normal text-gold-light">
                          <GoldDot />
                          <span className="truncate">{label}</span>
                        </span>
                      ))}
                    </div>
                    <WishlistButton />
                  </div>

                  <h1 className={`${NAME} mt-5 min-[50.625rem]:mt-6`}>{product.name}</h1>
                  {product.tagline ? <p className="mt-4 max-w-[36.5rem] text-lead text-fg-60">{product.tagline}</p> : null}
                  {summary.count > 0 ? (
                    <a href="#reviews" className="mt-2 inline-flex min-h-11 w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-[4px] text-fg-60 transition-colors duration-200 hover:text-gold-bright">
                      <RatingStars rating={summary.average} />
                      <span>
                        <span className="font-medium text-fg">{summary.average.toFixed(1)}</span> · {pluralise(summary.count, "review")}
                      </span>
                    </a>
                  ) : null}
                </header>

                {/* The price of the choices as they stand, and when it can be had. */}
                <div className="card-noir flex min-w-0 flex-col gap-3 px-4 py-4 min-[22.5rem]:px-5 min-[22.5rem]:py-5">
                  <BuyPrice />
                  <span aria-hidden className="rule-fade-start block" />
                  <BuyAvailability />
                </div>

                {description ? <Paragraphs text={description} className="max-w-[68ch] gap-4 text-fg-80" /> : null}
              </Reveal>

              {product.quoteOnly ? <QuoteOnlyPanel slug={product.slug} name={product.name} /> : <ProductConfigurator />}

              <ProductDetails product={product} />
            </div>
          </div>
        </div>

        <ProductReviews reviews={reviews} summary={summary} productName={product.name} />
        <ProductRow id="bought-together" tag="Goes with this" heading="Add to your order" products={boughtTogether} />
        <ProductRow id="related-products" tag="More from the menu" heading="Related items" products={alsoLike} />
        {/* The footer brings its own space above; this is the rest of a section's distance. */}
        <div aria-hidden className="h-16 min-[50.625rem]:h-24" />
        <ProductJsonLd product={product} summary={summary} today={today} />
      </ProductBuyProvider>
    </MotionRoot>
  );
}
