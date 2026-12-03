import type { Metadata } from "next";
import { imageUrl } from "@/lib/media";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/site";
import { truncate } from "@/lib/utils";
import type { MediaImage } from "@/modules/catalog/types";

/** Metadata and structured-data helpers shared by the public pages (ARCHITECTURE §18). */

/**
 * U+2028 and U+2029 are valid in JSON but end a line in older JavaScript parsers. The patterns
 * are built from char codes because a raw separator inside a regex literal is a syntax error.
 */
const LINE_SEPARATOR = new RegExp(String.fromCharCode(0x2028), "g");
const PARAGRAPH_SEPARATOR = new RegExp(String.fromCharCode(0x2029), "g");

/**
 * Serialises structured data for a `<script type="application/ld+json">` element.
 * "<" is escaped so stored text can never close the script element; the other escapes
 * keep the output valid inside HTML and as a JavaScript string.
 */
export function serialiseJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(LINE_SEPARATOR, "\\u2028")
    .replace(PARAGRAPH_SEPARATOR, "\\u2029");
}

type ImageRef = Pick<MediaImage, "provider" | "publicId" | "alt">;

/** A 1200 × 630 social image cropped from a stored photograph. */
export function socialImage(image: ImageRef): { url: string; width: number; height: number; alt: string } {
  return { url: imageUrl(image, { width: 1200, height: 630, siteUrl: siteUrl() }), width: 1200, height: 630, alt: image.alt };
}

/** One sentence-length description from longer text. */
export function metaDescription(text: string, max = 160): string {
  return truncate(text.replace(/\s+/g, " ").trim(), max);
}

type PageMetadataInput = {
  title: string;
  description?: string;
  /** Canonical path of the page, e.g. "/shop/cakes". */
  path: string;
  image?: ImageRef | null;
  /** False for filtered, sorted or searched views: they point at the canonical page and stay out of the index. */
  index?: boolean;
};

/** Title, description, canonical address and Open Graph data for a public page. */
export function pageMetadata({ title, description, path, image, index = true }: PageMetadataInput): Metadata {
  const summary = description ? metaDescription(description) : undefined;
  return {
    title,
    description: summary,
    alternates: { canonical: path },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_NG",
      title,
      description: summary,
      url: path,
      images: image ? [socialImage(image)] : undefined,
    },
  };
}

/** Kobo as a decimal naira string for structured data: 2500050 → "25000.50". Integer arithmetic only. */
export function nairaDecimal(kobo: number): string {
  const whole = Math.floor(kobo / 100);
  return `${whole}.${(kobo % 100).toString().padStart(2, "0")}`;
}

/** A schema.org BreadcrumbList. The last item is the current page. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** A schema.org FAQPage from plain-text questions and answers. */
export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export type SchemaAvailability = "InStock" | "OutOfStock" | "MadeToOrder" | "LimitedAvailability";

type ProductJsonLdInput = {
  name: string;
  description: string;
  path: string;
  images: ImageRef[];
  sku?: string;
  category?: string;
  /** Leave out for products sold only by quotation: they have no fixed offer. */
  offer?: { minPrice: number; maxPrice: number; availability: SchemaAvailability } | null;
  /** Only when real approved reviews exist. */
  rating?: { average: number; count: number } | null;
};

/** A schema.org Product with its Offer (or AggregateOffer when sizes differ in price). */
export function productJsonLd(input: ProductJsonLdInput) {
  const url = absoluteUrl(input.path);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    url,
    brand: { "@type": "Brand", name: SITE_NAME },
  };
  if (input.images.length) data.image = input.images.slice(0, 6).map((image) => imageUrl(image, { width: 1200, height: 1200, siteUrl: siteUrl() }));
  if (input.sku) data.sku = input.sku;
  if (input.category) data.category = input.category;
  if (input.offer) {
    const availability = `https://schema.org/${input.offer.availability}`;
    data.offers =
      input.offer.maxPrice > input.offer.minPrice
        ? { "@type": "AggregateOffer", priceCurrency: "NGN", lowPrice: nairaDecimal(input.offer.minPrice), highPrice: nairaDecimal(input.offer.maxPrice), availability, url }
        : { "@type": "Offer", priceCurrency: "NGN", price: nairaDecimal(input.offer.minPrice), availability, url };
  }
  if (input.rating && input.rating.count > 0) {
    data.aggregateRating = { "@type": "AggregateRating", ratingValue: input.rating.average.toFixed(1), reviewCount: input.rating.count, bestRating: 5, worstRating: 1 };
  }
  return data;
}
