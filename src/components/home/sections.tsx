import Link from "next/link";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Category, ProductCardData } from "@/modules/catalog/types";
import type { Faq, GalleryItem, HomeContent, HomeSection, Testimonial } from "@/modules/content/types";
import { ArrowLink } from "@/components/brand/arrow-button";
import { FramedMedia } from "@/components/brand/framed-media";
import { CategoryGlyph } from "@/components/brand/logo";
import { MediaImg } from "@/components/brand/media-image";
import { PricePill } from "@/components/brand/price-pill";
import { SectionHeading } from "@/components/brand/section-heading";
import { Paragraphs } from "@/components/data/markdown";
import { NewsletterForm } from "@/components/home/newsletter-form";
import { ProductCard, ProductGrid } from "@/components/product/product-card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/**
 * Homepage sections. Each takes the staff-editable text for its section plus the data it shows,
 * and renders nothing when it has nothing real to show.
 */

/** Where a category's storefront page lives. The three core collections have editorial pages. */
export function categoryHref(slug: string): string {
  return ["cakes", "small-chops", "drinks"].includes(slug) ? `/${slug}` : `/shop/${slug}`;
}

function SectionLink({ section, className }: { section: HomeSection; className?: string }) {
  if (!section.ctaLabel || !section.ctaHref) return null;
  return (
    <Button asChild variant="secondary" className={className}>
      <Link href={section.ctaHref}>{section.ctaLabel}</Link>
    </Button>
  );
}

// ─────────────────────────────── Hero ───────────────────────────────

export function Hero({ hero }: { hero: HomeContent["hero"] }) {
  return (
    <section aria-labelledby="hero-heading" className="container-page pb-6 pt-8 sm:pt-14">
      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        {hero.eyebrow ? <p className="text-eyebrow text-champagne-ink">{hero.eyebrow}</p> : null}
        <h1 id="hero-heading" className="text-display mt-4 text-espresso sm:mt-5">
          {hero.heading} {hero.headingAccent ? <span className="italic text-cocoa">{hero.headingAccent}</span> : null}
        </h1>
        {hero.body ? <p className="text-body-lg mt-5 max-w-[52ch] text-cocoa sm:mt-6">{hero.body}</p> : null}
        <div className="mt-7 flex w-full flex-col items-stretch justify-center gap-3 xs:w-auto xs:flex-row xs:items-center sm:mt-9">
          {hero.primaryCtaLabel ? (
            <ArrowLink href={hero.primaryCtaHref || "/shop"} size="lg">
              {hero.primaryCtaLabel}
            </ArrowLink>
          ) : null}
          {hero.secondaryCtaLabel ? (
            <Button asChild variant="secondary" size="lg">
              <Link href={hero.secondaryCtaHref || "/custom-order"}>{hero.secondaryCtaLabel}</Link>
            </Button>
          ) : null}
        </div>
      </div>
      {hero.image ? <FramedMedia image={hero.image} ratio="panorama" sizes="(min-width: 1400px) 1240px, 94vw" priority className="mt-10 rounded-card sm:mt-14" /> : null}
    </section>
  );
}

// ─────────────────────────────── Categories ───────────────────────────────

export function CategoriesSection({ section, categories }: { section: HomeSection; categories: Category[] }) {
  if (categories.length === 0) return null;
  return (
    <section aria-labelledby="home-categories" className="container-page section-y">
      <SectionHeading id="home-categories" eyebrow={section.eyebrow} heading={section.heading} body={section.body || undefined} />
      <ul className="mt-10 grid gap-4 sm:mt-14 sm:grid-cols-3 sm:gap-5">
        {categories.map((category) => (
          <li key={category.id}>
            <Link href={categoryHref(category.slug)} className="group/category relative block overflow-hidden rounded-card bg-blush">
              <div className="media-frame relative aspect-[4/3] sm:aspect-[4/5]">
                {category.image ? <MediaImg image={category.image} sizes="(min-width: 640px) 31vw, 94vw" fill alt="" className="transition-transform duration-700 ease-brand group-hover/category:scale-[1.04]" /> : null}
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-deep/80 via-deep/20 to-transparent" />
              </div>
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 sm:p-6">
                <div className="min-w-0 text-ivory">
                  <h3 className="text-h3">{category.name}</h3>
                  {category.description ? <p className="mt-1 line-clamp-2 text-sm text-ivory/85">{category.description}</p> : null}
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ivory text-espresso transition-transform duration-300 ease-brand group-hover/category:-translate-y-0.5">
                  <CategoryGlyph glyph={category.glyph} className="size-5" />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─────────────────────────────── Product rows ───────────────────────────────

export function ProductRowSection({ id, section, products, tinted = false }: { id: string; section: HomeSection; products: ProductCardData[]; tinted?: boolean }) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby={id} className={cn("section-y", tinted && "bg-ivory-deep")}>
      <div className="container-page">
        <SectionHeading id={id} eyebrow={section.eyebrow} heading={section.heading} body={section.body || undefined} />
        <ProductGrid className="mt-10 sm:mt-14">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ProductGrid>
        <div className="mt-10 flex justify-center">
          <SectionLink section={section} />
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────── Signature cakes ───────────────────────────────

/**
 * Large cards that stack as the page scrolls (adapted from the Cafenza highlights section).
 * Stacking is pure CSS (`position: sticky`) from `md` up; smaller screens and visitors who
 * prefer reduced motion get a plain list.
 */
export function SignatureSection({ section, products }: { section: HomeSection; products: ProductCardData[] }) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby="home-signature" className="container-page section-y">
      <SectionHeading id="home-signature" eyebrow={section.eyebrow} heading={section.heading} body={section.body || undefined} />
      <ol className="mt-10 flex flex-col gap-5 sm:mt-14">
        {products.map((product, index) => {
          const image = product.images[0];
          return (
            <li key={product.id} className="md:sticky md:motion-reduce:static" style={{ top: `calc(6rem + ${index * 1.25}rem)` }}>
              <article className="grid overflow-hidden rounded-card bg-white shadow-card md:grid-cols-2">
                <div className="media-frame relative aspect-[4/3] bg-blush md:aspect-auto md:min-h-[26rem]">{image ? <MediaImg image={image} sizes="(min-width: 768px) 46vw, 94vw" fill /> : null}</div>
                <div className="flex flex-col justify-center gap-4 p-6 sm:p-10">
                  <p className="text-eyebrow text-champagne-ink">
                    {String(index + 1).padStart(2, "0")} / {String(products.length).padStart(2, "0")}
                  </p>
                  <h3 className="text-h2 text-espresso">{product.name}</h3>
                  {product.shortDescription ? <p className="text-body-lg max-w-[44ch] text-cocoa">{product.shortDescription}</p> : null}
                  <div className="mt-2 flex flex-col items-start gap-3 2xs:flex-row 2xs:flex-wrap 2xs:items-center">
                    <PricePill minPrice={product.minPrice} maxPrice={product.maxPrice} size="lg" />
                    <ArrowLink href={`/product/${product.slug}`} size="lg" aria-label={`View ${product.name}`}>
                      {product.quoteOnly ? "Learn more" : "Customise"}
                    </ArrowLink>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ol>
      <div className="mt-10 flex justify-center">
        <SectionLink section={section} />
      </div>
    </section>
  );
}

// ─────────────────────────────── Split call-to-action panels ───────────────────────────────

export function SplitCta({ id, section, tone = "dark", flip = false }: { id: string; section: HomeSection; tone?: "dark" | "blush"; flip?: boolean }) {
  const dark = tone === "dark";
  return (
    <section aria-labelledby={id} className="container-page section-y-sm">
      <div className={cn("grid items-stretch gap-0 overflow-hidden rounded-card lg:grid-cols-2", dark ? "on-dark bg-deep" : "bg-blush")}>
        <div className={cn("flex flex-col justify-center gap-6 p-6 sm:p-12 lg:p-16", flip && "lg:order-2")}>
          <SectionHeading id={id} eyebrow={section.eyebrow} heading={section.heading} body={section.body || undefined} align="left" tone={dark ? "dark" : "light"} />
          {section.ctaLabel && section.ctaHref ? (
            <div>
              <ArrowLink href={section.ctaHref} size="lg" tone={dark ? "light" : "dark"}>
                {section.ctaLabel}
              </ArrowLink>
            </div>
          ) : null}
        </div>
        {section.image ? (
          <div className="p-2 pt-0 lg:p-3">
            <FramedMedia image={section.image} ratio="landscape" sizes="(min-width: 1024px) 46vw, 94vw" className="h-full lg:aspect-auto lg:min-h-[28rem]" />
          </div>
        ) : null}
      </div>
    </section>
  );
}

// ─────────────────────────────── Collections (small chops, drinks) ───────────────────────────────

export function CollectionShowcase({ id, section, products, flip = false }: { id: string; section: HomeSection; products: ProductCardData[]; flip?: boolean }) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby={id} className="container-page section-y">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className={cn("flex flex-col gap-7", flip && "lg:order-2")}>
          <SectionHeading id={id} eyebrow={section.eyebrow} heading={section.heading} body={section.body || undefined} align="left" />
          <div>
            <SectionLink section={section} />
          </div>
          {section.image ? <FramedMedia image={section.image} ratio="landscape" sizes="(min-width: 1024px) 38vw, 94vw" className="mt-auto hidden lg:block lg:aspect-[4/3]" /> : null}
        </div>
        <div className="grid grid-cols-1 gap-4 xs:grid-cols-2 sm:gap-5">
          {products.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} sizes="(min-width: 1024px) 28vw, (min-width: 480px) 46vw, 94vw" />
          ))}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────── Story ───────────────────────────────

export function StorySection({ section }: { section: HomeSection }) {
  return (
    <section aria-labelledby="home-story" className="bg-ivory-deep">
      <div className="container-page section-y grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        {section.image ? <FramedMedia image={section.image} ratio="landscape" sizes="(min-width: 1024px) 46vw, 94vw" className="rounded-card" /> : null}
        <div className="flex flex-col gap-7">
          <SectionHeading id="home-story" eyebrow={section.eyebrow} heading={section.heading} align="left" />
          {section.body ? <Paragraphs text={section.body} className="text-body-lg max-w-[56ch] space-y-4 text-cocoa" /> : null}
          {section.stats.length > 0 ? (
            <dl className="grid grid-cols-1 gap-5 border-t border-line-strong pt-6 2xs:grid-cols-2 sm:grid-cols-3">
              {section.stats.map((stat, index) => (
                // Staff may repeat or leave out a label, so the position is the key.
                <div key={index}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className="font-serif text-4xl font-medium text-espresso">{stat.value}</dd>
                  <p className="mt-1 text-sm text-cocoa">{stat.label}</p>
                </div>
              ))}
            </dl>
          ) : null}
          <div>
            <SectionLink section={section} />
          </div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────── Testimonials ───────────────────────────────

export function TestimonialsSection({ section, testimonials }: { section: HomeSection; testimonials: Testimonial[] }) {
  if (testimonials.length === 0) return null;
  return (
    <section aria-labelledby="home-testimonials" className="container-page section-y">
      <SectionHeading id="home-testimonials" eyebrow={section.eyebrow} heading={section.heading} />
      <ul className="mt-10 grid gap-4 sm:mt-14 md:grid-cols-3 md:gap-5">
        {testimonials.slice(0, 3).map((item) => (
          <li key={item.id} className="flex flex-col gap-5 rounded-card bg-blush p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-0.5 text-champagne-ink" role="img" aria-label={`${item.rating} out of 5 stars`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <Star key={index} className={cn("size-4", index < item.rating ? "fill-current" : "opacity-30")} aria-hidden />
                ))}
              </div>
              {/* Seeded placeholders are labelled, and are never shown on a production deployment. */}
              {item.isSample ? (
                <Badge tone="neutral" size="sm">
                  Sample
                </Badge>
              ) : null}
            </div>
            <blockquote className="flex-1 font-serif text-xl leading-snug text-espresso">“{item.quote}”</blockquote>
            <footer className="flex items-center gap-3 border-t border-line-strong pt-4">
              {/* The customer's photo beside their name; the name says who it is. */}
              {item.image ? (
                <div className="relative size-12 shrink-0 overflow-hidden rounded-full bg-ivory-deep">
                  <MediaImg image={item.image} sizes="48px" fill alt="" />
                </div>
              ) : null}
              <div className="min-w-0">
                <p className="font-semibold break-anywhere text-espresso">{item.authorName}</p>
                {item.authorDetail ? <p className="text-sm break-anywhere text-cocoa">{item.authorDetail}</p> : null}
              </div>
            </footer>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─────────────────────────────── Gallery ───────────────────────────────

export function GallerySection({ section, items }: { section: HomeSection; items: GalleryItem[] }) {
  if (items.length < 3) return null;
  const shown = items.slice(0, 6);
  return (
    <section aria-labelledby="home-gallery" className="container-page section-y">
      <SectionHeading id="home-gallery" eyebrow={section.eyebrow} heading={section.heading} />
      <ul className="mt-10 grid grid-cols-2 gap-2.5 sm:mt-14 sm:gap-4 md:grid-cols-3">
        {shown.map((item, index) => (
          <li key={item.id} className={cn("relative overflow-hidden rounded-media bg-blush", index === 0 ? "col-span-2 aspect-[16/10] md:col-span-1 md:row-span-2 md:aspect-auto" : "aspect-square md:aspect-[4/3]")}>
            <MediaImg image={item.image} sizes="(min-width: 768px) 31vw, 94vw" fill />
            {/* Seeded placeholders are labelled, and are never shown on a production deployment. */}
            {item.isSample ? (
              <Badge tone="neutral" size="sm" className="absolute left-2 top-2 shadow-card sm:left-3 sm:top-3">
                Sample
              </Badge>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="mt-10 flex justify-center">
        <SectionLink section={section} />
      </div>
    </section>
  );
}

// ─────────────────────────────── Catering ───────────────────────────────

export function CateringSection({ section }: { section: HomeSection }) {
  if (!section.image) return <SplitCta id="home-catering" section={section} tone="blush" />;
  return (
    <section aria-labelledby="home-catering" className="container-page section-y-sm">
      <FramedMedia image={section.image} ratio="none" sizes="(min-width: 1400px) 1240px, 94vw" scrim className="on-dark min-h-[30rem] w-full rounded-card sm:min-h-[32rem]" alt="">
        <div className="flex h-full flex-col justify-end gap-5 p-6 sm:p-12 lg:max-w-3xl lg:p-16">
          <SectionHeading id="home-catering" eyebrow={section.eyebrow} heading={section.heading} body={section.body || undefined} align="left" tone="dark" />
          {section.ctaLabel && section.ctaHref ? (
            <div>
              <ArrowLink href={section.ctaHref} size="lg" tone="light">
                {section.ctaLabel}
              </ArrowLink>
            </div>
          ) : null}
        </div>
      </FramedMedia>
    </section>
  );
}

// ─────────────────────────────── Newsletter ───────────────────────────────

export function NewsletterSection({ section }: { section: HomeSection }) {
  return (
    <section aria-labelledby="home-newsletter" className="container-page section-y-sm">
      <div className="flex flex-col items-center gap-6 rounded-card bg-blush px-5 py-12 text-center sm:px-10 sm:py-16">
        <SectionHeading id="home-newsletter" eyebrow={section.eyebrow || undefined} heading={section.heading} body={section.body || undefined} />
        <NewsletterForm source="home" />
        <p className="text-sm text-cocoa">Unsubscribe at any time.</p>
      </div>
    </section>
  );
}

// ─────────────────────────────── FAQ ───────────────────────────────

export function FaqSection({ section, faqs }: { section: HomeSection; faqs: Faq[] }) {
  if (faqs.length === 0) return null;
  return (
    <section aria-labelledby="home-faq" className="container-page section-y">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
        <div className="flex flex-col gap-6">
          <SectionHeading id="home-faq" eyebrow={section.eyebrow} heading={section.heading} align="left" />
          <div>
            <SectionLink section={section} />
          </div>
        </div>
        <Accordion type="single" collapsible className="border-t border-line">
          {faqs.map((faq) => (
            <AccordionItem key={faq.id} value={faq.id}>
              <AccordionTrigger>{faq.question}</AccordionTrigger>
              <AccordionContent>
                <Paragraphs text={faq.answer} className="max-w-[62ch] space-y-3" />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
