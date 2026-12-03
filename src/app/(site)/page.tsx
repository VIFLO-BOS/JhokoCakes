import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { listCategories, listProductCards, listProductCardsByIds } from "@/modules/catalog";
import { getContent, listFaqs, listGallery, listTestimonials } from "@/modules/content";
import type { HomeSection } from "@/modules/content/types";
import {
  CategoriesSection,
  CateringSection,
  CollectionShowcase,
  FaqSection,
  GallerySection,
  Hero,
  NewsletterSection,
  ProductRowSection,
  SignatureSection,
  SplitCta,
  StorySection,
  TestimonialsSection,
} from "@/components/home/sections";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

/** Served from cache; refreshed when staff change content or products, and at least hourly. */
export const revalidate = 3600;

export default async function HomePage() {
  const home = await getContent("home");
  const enabled = home.sections.filter((section) => section.enabled);
  const has = (key: HomeSection["key"]) => enabled.some((section) => section.key === key);
  const signature = enabled.find((section) => section.key === "signature");

  // Only fetch what the enabled sections need.
  const [categories, bestsellers, signatureCakes, smallChops, drinks, testimonials, gallery, faqs] = await Promise.all([
    has("categories") ? listCategories({ activeOnly: true }) : [],
    has("bestsellers") ? listProductCards({ bestseller: true, pageSize: 3 }).then((page) => page.items) : [],
    signature ? (signature.productIds.length ? listProductCardsByIds(signature.productIds.slice(0, 4)) : listProductCards({ categorySlug: "cakes", featured: true, pageSize: 4 }).then((page) => page.items)) : [],
    has("small_chops") ? listProductCards({ categorySlug: "small-chops", pageSize: 4 }).then((page) => page.items) : [],
    has("drinks") ? listProductCards({ categorySlug: "drinks", pageSize: 4 }).then((page) => page.items) : [],
    has("testimonials") ? listTestimonials({ publishedOnly: true }) : [],
    has("gallery") ? listGallery({ publishedOnly: true, limit: 6 }) : [],
    has("faq") ? listFaqs({ publishedOnly: true, homeOnly: true }) : [],
  ]);

  const render = (section: HomeSection) => {
    switch (section.key) {
      case "categories":
        return <CategoriesSection section={section} categories={categories} />;
      case "bestsellers":
        return <ProductRowSection id="home-bestsellers" section={section} products={bestsellers} tinted />;
      case "signature":
        return <SignatureSection section={section} products={signatureCakes} />;
      case "custom":
        return <SplitCta id="home-custom" section={section} tone="dark" />;
      case "small_chops":
        return <CollectionShowcase id="home-small-chops" section={section} products={smallChops} />;
      case "drinks":
        return <CollectionShowcase id="home-drinks" section={section} products={drinks} flip />;
      case "story":
        return <StorySection section={section} />;
      case "testimonials":
        return <TestimonialsSection section={section} testimonials={testimonials} />;
      case "gallery":
        return <GallerySection section={section} items={gallery} />;
      case "catering":
        return <CateringSection section={section} />;
      case "newsletter":
        return <NewsletterSection section={section} />;
      case "faq":
        return <FaqSection section={section} faqs={faqs} />;
    }
  };

  return (
    <>
      <Hero hero={home.hero} />
      {enabled.map((section) => (
        <div key={section.key}>{render(section)}</div>
      ))}
    </>
  );
}
