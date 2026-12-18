import type { Metadata } from "next";
import { formatMinutes } from "@/lib/dates";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { listProductCards } from "@/modules/catalog";
import type { MediaImage, ProductCardData } from "@/modules/catalog/types";
import { getContent } from "@/modules/content";
import { getStoreRating } from "@/modules/reviews";
import { getSettings } from "@/modules/settings";
import { BestSellers, LandingHero, NewsletterBand, Occasions, PromiseStrip, TrendingNow, TrustStrip } from "@/components/home/landing";
import { MotionRoot } from "@/components/motion/reveal";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — ${SITE_TAGLINE}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

/** Served from cache; refreshed when staff change content or products, and at least hourly. */
export const revalidate = 3600;

/**
 * Decorative photos beside the newsletter sign-up, from the sample photography. The left one
 * gives way to the newsletter section's own image once staff set one in the content editor.
 */
const NEWSLETTER_IMAGES: { left: MediaImage; right: MediaImage } = {
  left: {
    provider: "local",
    publicId: "seed/cake-cupcakes",
    width: 1400,
    height: 933,
    alt: "",
  },
  right: {
    provider: "local",
    publicId: "seed/gallery-gift-box",
    width: 1400,
    height: 933,
    alt: "",
  },
};

/** "Order before 11 AM" from the same-day cut-off in settings, or null when same-day is off. */
function sameDayLabel(settings: { sameDayEnabled: boolean; sameDayCutoffMinutes: number }): string | null {
  if (!settings.sameDayEnabled) return null;
  return `Order before ${formatMinutes(settings.sameDayCutoffMinutes).replace(":00", "")}`;
}

export default async function HomePage() {
  const [home, rating, preparation, bestsellerPage, popularPage] = await Promise.all([
    getContent("home"),
    getStoreRating(),
    getSettings("orderPreparation"),
    listProductCards({ bestseller: true, pageSize: 4 }),
    listProductCards({ sort: "popular", pageSize: 12 }),
  ]);

  // Best sellers are the products staff marked as such, topped up with the most ordered when
  // fewer than four are marked. Trending shows the next most ordered, without repeating them.
  const bestsellers: ProductCardData[] = [...bestsellerPage.items];
  for (const product of popularPage.items) {
    if (bestsellers.length >= 4) break;
    if (!bestsellers.some((item) => item.id === product.id)) bestsellers.push(product);
  }
  const trending = popularPage.items.filter((product) => !bestsellers.some((item) => item.id === product.id)).slice(0, 5);

  const newsletter = home.sections.find((section) => section.key === "newsletter" && section.enabled);
  const sameDay = sameDayLabel(preparation);

  return (
    <MotionRoot>
      <div className="bg-white">
        <LandingHero hero={home.hero} rating={rating} sameDayLabel={sameDay} />
        <PromiseStrip sameDayLabel={sameDay} />
        <BestSellers products={bestsellers} />
        <TrendingNow products={trending} />
        <Occasions />
        <NewsletterBand section={newsletter} images={NEWSLETTER_IMAGES} />
        <TrustStrip />
      </div>
    </MotionRoot>
  );
}
