import Link from "next/link";
import type { Product, ProductCardData } from "@/modules/catalog/types";
import type { RatingSummary, Review } from "@/modules/reviews/types";
import { Paragraphs } from "@/components/data/markdown";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/content/breadcrumbs";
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
 * From `lg` the page is two columns and the gallery stays in view while the (usually taller)
 * details column scrolls; below `lg` the gallery comes first and the add-to-cart bar is fixed
 * to the bottom of the screen.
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
  if (product.badges.bestseller) labels.push("Bestseller");
  if (product.badges.isNew) labels.push("New");
  if (product.badges.limited) labels.push("Limited");
  return labels;
}

export function ProductView({ product, today, reviews, summary, related, boughtTogether }: Props) {
  const description = product.description || product.shortDescription;
  const badges = badgesFor(product);
  const togetherIds = new Set(boughtTogether.map((card) => card.id));
  const alsoLike = related.filter((card) => !togetherIds.has(card.id) && card.id !== product.id);

  return (
    <ProductBuyProvider product={product} today={today}>
      <div className="container-page pt-4 sm:pt-8">
        <Breadcrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Shop", href: "/shop" },
            { name: product.categoryName, href: `/shop/${product.categorySlug}` },
            { name: product.name, href: `/product/${product.slug}` },
          ]}
        />

        <div className="mt-4 grid min-w-0 gap-8 sm:mt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
          <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <ProductGallery images={product.images} name={product.name} type={product.type} />
          </div>

          <div className="flex min-w-0 flex-col gap-7">
            <header className="flex min-w-0 flex-col gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Link href={`/shop/${product.categorySlug}`} className="text-eyebrow inline-flex min-h-6 items-center text-champagne-ink hover:text-espresso">
                  {product.categoryName}
                </Link>
                {badges.map((label) => (
                  <Badge key={label} tone="blush" size="sm">
                    {label}
                  </Badge>
                ))}
              </div>
              <div className="flex min-w-0 items-start justify-between gap-3">
                <h1 className="text-h1 min-w-0 break-anywhere text-espresso">{product.name}</h1>
                <WishlistButton className="mt-1" />
              </div>
              {product.tagline ? <p className="text-body-lg text-cocoa">{product.tagline}</p> : null}
              {summary.count > 0 ? (
                <a href="#reviews" className="inline-flex min-h-11 w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-sm text-sm text-cocoa hover:text-espresso">
                  <RatingStars rating={summary.average} />
                  <span>
                    <span className="font-semibold text-espresso">{summary.average.toFixed(1)}</span> · {pluralise(summary.count, "review")}
                  </span>
                </a>
              ) : null}
            </header>

            <div className="flex min-w-0 flex-col gap-2.5 border-y border-line py-5">
              <BuyPrice />
              <BuyAvailability />
            </div>

            {description ? <Paragraphs text={description} className="text-body-lg max-w-[62ch] text-cocoa" /> : null}

            {product.quoteOnly ? <QuoteOnlyPanel slug={product.slug} name={product.name} /> : <ProductConfigurator />}

            <ProductDetails product={product} />
          </div>
        </div>
      </div>

      <ProductReviews reviews={reviews} summary={summary} productName={product.name} />
      <ProductRow id="bought-together" eyebrow="Complete the table" heading="Often ordered together" products={boughtTogether} tinted />
      <ProductRow id="related-products" eyebrow="More to love" heading="You may also like" products={alsoLike} />
      <ProductJsonLd product={product} summary={summary} today={today} />
    </ProductBuyProvider>
  );
}
