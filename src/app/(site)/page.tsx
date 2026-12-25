import type { Metadata, ResolvingMetadata } from "next";
import { WEEKDAY_NAMES } from "@/lib/dates";
import { SITE_NAME } from "@/lib/site";
import { getMenuFacts, getPriceRange, listCategories, listProductCards } from "@/modules/catalog";
import type { MediaImage, ProductCardData } from "@/modules/catalog/types";
import { getContent, listFaqs, listGallery, listTestimonials } from "@/modules/content";
import { GALLERY_TAG_LABELS, type HomeContent, type HomeSection, type HomeSectionKey } from "@/modules/content/types";
import { EVENT_TYPES, EVENT_TYPE_LABELS } from "@/modules/custom-orders/types";
import { label as stageLabel, timelineSteps } from "@/modules/orders/state";
import { paymentsConfigured } from "@/modules/payments";
import { getStoreRating } from "@/modules/reviews";
import { listDeliveryZones, listPickupLocations } from "@/modules/scheduling";
import { getSettings } from "@/modules/settings";
import { BestSellers } from "@/components/home/front/best-sellers";
import { Closing } from "@/components/home/front/closing";
import {
  BEST_SELLERS_COPY,
  CLOSING_COPY,
  CUSTOM_CAKES_COPY,
  GALLERY_COPY,
  HERO_COPY,
  HOW_IT_WORKS_COPY,
  MENU_COPY,
  MORE_COPY,
  NUMBERS_COPY,
  OCCASIONS_COPY,
  PRICES_COPY,
  QUESTIONS_COPY,
  REVIEWS_COPY,
} from "@/components/home/front/copy";
import { CustomCakes } from "@/components/home/front/custom-cakes";
import { GalleryBento } from "@/components/home/front/gallery";
import { Hero } from "@/components/home/front/hero";
import { HowItWorks } from "@/components/home/front/how-it-works";
import { MenuCards } from "@/components/home/front/menu";
import { MoreFromMenu } from "@/components/home/front/more";
import { Numbers } from "@/components/home/front/numbers";
import { Occasions } from "@/components/home/front/occasions";
import { Prices } from "@/components/home/front/prices";
import { Questions } from "@/components/home/front/questions";
import { Reviews } from "@/components/home/front/reviews";
import type { CategoryLink, Cta, GalleryCard, HomeCategory, MoreProduct, NumberCard, OpenDay, PriceCategory, ReviewCard, SectionText } from "@/components/home/front/types";
import { MotionRoot } from "@/components/motion/reveal";
import { isCollectionSlug } from "@/components/shop/collections";

/** Served from cache; refreshed when staff change content, products or settings, and at least hourly. */
export const revalidate = 3600;

/** The template has three category cards, so the home page shows the first three categories. */
const CATEGORY_LIMIT = 3;

// ─────────────────────────────── Stored text or the default ───────────────────────────────

const or = (stored: string | undefined, fallback: string): string => stored?.trim() || fallback;

/** An address staff typed is used only when it is a page on this site or a secure link. */
const isHref = (value: string): boolean => /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value);

/**
 * The stored home section behind a slot. A section staff switched off in the content editor is
 * not shown. One that is missing from the stored content is shown with the default words.
 */
function storedSection(home: HomeContent, key: HomeSectionKey): { hidden: boolean; section: HomeSection | undefined } {
  const section = home.sections.find((item) => item.key === key);
  return { hidden: section ? !section.enabled : false, section };
}

/** Each field is the stored one when staff wrote it, and the default otherwise. Returns only the three fields, so nothing else rides along into a section. */
function sectionText(section: HomeSection | undefined, fallback: SectionText): SectionText {
  return { tag: or(section?.eyebrow, fallback.tag), title: or(section?.heading, fallback.title), lead: or(section?.body, fallback.lead) };
}

/** A stored button needs both its label and a usable address; otherwise the default button stands. */
function sectionCta(section: HomeSection | undefined, fallback: Cta): Cta {
  const label = section?.ctaLabel.trim() ?? "";
  const href = section?.ctaHref.trim() ?? "";
  return label && isHref(href) ? { label, href } : fallback;
}

/**
 * The custom-cake panel sets its heading on two lines, the second dimmer, and staff store one
 * line. It breaks after the first comma, or after the default first line when the heading starts
 * with it, or at the space nearest the middle.
 */
function splitHeading(heading: string): { title: string; titleDim: string } {
  const comma = heading.indexOf(", ");
  if (comma > 0) return { title: heading.slice(0, comma + 1), titleDim: heading.slice(comma + 2) };
  const first = CUSTOM_CAKES_COPY.title;
  if (heading.toLowerCase().startsWith(`${first.toLowerCase()} `)) return { title: heading.slice(0, first.length), titleDim: heading.slice(first.length + 1) };
  let split = -1;
  for (let index = heading.indexOf(" "); index !== -1; index = heading.indexOf(" ", index + 1)) {
    if (split === -1 || Math.abs(index - heading.length / 2) < Math.abs(split - heading.length / 2)) split = index;
  }
  return split === -1 ? { title: heading, titleDim: "" } : { title: heading.slice(0, split), titleDim: heading.slice(split + 1) };
}

/**
 * The hero's words: the stored ones where staff wrote them, the defaults otherwise. The page and
 * its title and description both read them here, so the three always say the same thing.
 */
function heroText(home: HomeContent, payOnline: boolean): { badge: string; heading: string; accent: string; lead: string } {
  const lead = or(home.hero.body, HERO_COPY.lead);
  return {
    badge: or(home.hero.eyebrow, HERO_COPY.badge),
    heading: or(home.hero.heading, HERO_COPY.heading),
    // A stored heading keeps its own second line, even an empty one. The default second line goes only with the default heading.
    accent: home.hero.heading.trim() ? home.hero.headingAccent.trim() : HERO_COPY.accent,
    // The default lead ends with "pay online". A shop without online payment gets the same lead without that promise.
    lead: lead === HERO_COPY.lead && !payOnline ? HERO_COPY.leadNoOnlinePayment : lead,
  };
}

/** The title and both descriptions are the hero text the page shows, not a separate wording. */
export async function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  const [home, inherited] = await Promise.all([getContent("home"), parent]);
  const hero = heroText(home, paymentsConfigured());
  const title = `${SITE_NAME}: ${[hero.heading, hero.accent].filter(Boolean).join(" ")}`;
  return {
    title: { absolute: title },
    description: hero.lead,
    alternates: { canonical: "/" },
    // A page's openGraph block replaces the layout's whole block, so the layout's other fields and its share image are carried over by hand.
    openGraph: {
      type: "website",
      siteName: inherited.openGraph?.siteName ?? SITE_NAME,
      locale: inherited.openGraph?.locale,
      images: inherited.openGraph?.images,
      title,
      description: hero.lead,
    },
  };
}

// ─────────────────────────────── Small rules ───────────────────────────────

/** Where a category's storefront page lives. The three core collections have their own landing pages. */
const categoryHref = (slug: string): string => (isCollectionSlug(slug) ? `/${slug}` : `/shop/${slug}`);

/** 24 reads "24hr"; whole days from two up read "2 days". */
function noticeFigure(hours: number): { value: number; suffix: string } {
  return hours >= 48 && hours % 24 === 0 ? { value: hours / 24, suffix: " days" } : { value: hours, suffix: "hr" };
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

/** Takes one from each group in turn, so a row mixes the categories instead of listing one after another. */
function takeInTurn<T>(groups: T[][], limit: number): T[] {
  const picked: T[] = [];
  for (let round = 0; picked.length < limit && groups.some((group) => group.length > round); round += 1) {
    for (const group of groups) {
      const item = group[round];
      if (item !== undefined && picked.length < limit) picked.push(item);
    }
  }
  return picked;
}

// ─────────────────────────────── Page ───────────────────────────────

export default async function HomePage() {
  const [home, allCategories, bestsellerPage, popularPage, menuFacts, zones, pickupPoints, hours, gallery, testimonials, rating, faqs] = await Promise.all([
    getContent("home"),
    listCategories({ activeOnly: true }),
    listProductCards({ bestseller: true, pageSize: 7 }),
    listProductCards({ sort: "popular", pageSize: 48 }),
    getMenuFacts(),
    listDeliveryZones({ activeOnly: true }),
    listPickupLocations({ activeOnly: true }),
    getSettings("hours"),
    listGallery({ publishedOnly: true }),
    listTestimonials({ publishedOnly: true }),
    getStoreRating(),
    listFaqs({ publishedOnly: true, homeOnly: true }),
  ]);

  // Each category with its first six products and its lowest price. One without products has nothing to show.
  const categoryRows = await Promise.all(
    allCategories.map(async (category) => ({ category, page: await listProductCards({ categorySlug: category.slug, pageSize: 6 }), range: await getPriceRange(category.slug) })),
  );
  const listedRows = categoryRows.filter((row) => row.page.items.length > 0 && row.range.min > 0).slice(0, CATEGORY_LIMIT);
  const categories: HomeCategory[] = listedRows.map(({ category, page, range }) => ({
    id: category.id,
    slug: category.slug,
    name: category.name,
    href: categoryHref(category.slug),
    glyph: category.glyph,
    description: category.description,
    lowestPrice: range.min,
    image: page.items.find((product) => product.images[0])?.images[0] ?? category.image,
    products: page.items.map((product) => ({
      id: product.id,
      name: product.name,
      href: `/product/${product.slug}`,
      minPrice: product.minPrice,
      maxPrice: product.maxPrice,
      image: product.images[0] ?? null,
    })),
  }));
  const strip: CategoryLink[] = categories.map(({ id, slug, name, href, glyph }) => ({ id, slug, name, href, glyph }));

  // Slot 2: the first four products staff marked as best sellers, topped up with the most ordered.
  const bestSellers: ProductCardData[] = uniqueById([...bestsellerPage.items, ...popularPage.items]).slice(0, 4);

  // Slot 1: the hero carousel, the photographs of twelve different products, best sellers first.
  const fan = uniqueById([...bestsellerPage.items, ...popularPage.items])
    .flatMap((product) => (product.images[0] ? [{ id: product.id, image: product.images[0], name: product.name, href: `/product/${product.slug}` }] : []))
    .slice(0, 12);

  // Slot 6: the most ordered products that slot 2 does not show, one category after another.
  const shown = new Set(bestSellers.map((product) => product.id));
  const rest = popularPage.items.filter((product) => !shown.has(product.id));
  const categorySlugs = [...allCategories.map((category) => category.slug), ...new Set(rest.map((product) => product.categorySlug))].filter((slug, index, all) => all.indexOf(slug) === index);
  const glyphs = new Map(allCategories.map((category) => [category.slug, category.glyph]));
  const more: MoreProduct[] = takeInTurn(
    categorySlugs.map((slug) => rest.filter((product) => product.categorySlug === slug)),
    10,
  ).map((product) => ({
    id: product.id,
    name: product.name,
    href: `/product/${product.slug}`,
    shortDescription: product.shortDescription,
    image: product.images[0] ?? null,
    minPrice: product.minPrice,
    maxPrice: product.maxPrice,
    categoryName: product.categoryName,
    categoryGlyph: glyphs.get(product.categorySlug) ?? "sparkle",
  }));

  // Slot 3: every figure is read from the catalogue or the settings. A figure of zero is left out.
  const openDayCount = hours.days.filter((day) => !day.closed).length;
  const notice = menuFacts.shortestLeadTimeHours ? noticeFigure(menuFacts.shortestLeadTimeHours) : { value: 0, suffix: "" };
  const numberCards: NumberCard[] = (
    [
      { key: "items", value: menuFacts.productCount, suffix: "", ...NUMBERS_COPY.cards.items },
      { key: "zones", value: zones.length, suffix: "", ...NUMBERS_COPY.cards.zones },
      { key: "notice", ...notice, ...NUMBERS_COPY.cards.notice },
      { key: "days", value: openDayCount, suffix: "", ...NUMBERS_COPY.cards.days },
    ] satisfies NumberCard[]
  ).filter((card) => card.value > 0);
  // The count of pickup points stands in when one of the four is missing.
  if (numberCards.length < 4 && pickupPoints.length >= 1) numberCards.push({ key: "pickup", value: pickupPoints.length, suffix: "", ...NUMBERS_COPY.cards.pickup });

  // Slot 7: six photographs fill two even rows; five are two wide and three narrow; with fewer, three, two or one.
  const galleryCount = gallery.length >= 5 ? Math.min(gallery.length, 6) : gallery.length >= 3 ? 3 : gallery.length;
  const galleryCards: GalleryCard[] = gallery.slice(0, galleryCount).map((item) => ({
    id: item.id,
    image: item.image,
    tagLabel: GALLERY_TAG_LABELS[item.tag],
    title: item.caption || GALLERY_TAG_LABELS[item.tag],
    // A gallery item stores one line, its caption, and that is the title. The photograph's alt text is for screen readers and is not printed.
    description: "",
    isSample: item.isSample,
  }));

  // Slot 8: the drawings use real things: products, the open days and the order tracker's stage names.
  const picks = uniqueById([
    ...categories.flatMap((category) => category.products.slice(0, 1)),
    ...bestSellers.map((product) => ({ id: product.id, name: product.name, image: product.images[0] ?? null })),
  ])
    .flatMap((product) => (product.image ? [{ id: product.id, name: product.name, image: product.image }] : []))
    .slice(0, 3);
  const openDays: OpenDay[] = [1, 2, 3, 4, 5, 6, 0].map((day) => {
    const name = WEEKDAY_NAMES[day] ?? "";
    return { day, label: name.slice(0, 3).toUpperCase(), name, open: hours.days.some((entry) => entry.day === day && !entry.closed) };
  });
  const stages = timelineSteps("DELIVERY").map((status) => ({ key: status, label: stageLabel(status) }));

  // Slot 9: a testimonial without its own image borrows a photograph, one the page does not show elsewhere first.
  // The photograph card has no "Sample" badge, so a sample gallery photograph is never borrowed: real gallery
  // photographs come first, then the second photograph of a product, then the photographs the fan uses.
  const realGallery = [...gallery.slice(galleryCount), ...gallery.slice(0, galleryCount)].filter((item) => !item.isSample).map((item) => item.image);
  const secondPhotographs = uniqueById([...bestsellerPage.items, ...popularPage.items]).flatMap((product) => (product.images[1] ? [product.images[1]] : []));
  const spare: MediaImage[] = [...realGallery, ...secondPhotographs, ...fan.map((item) => item.image)];
  let borrowed = 0;
  const reviewCards: ReviewCard[] = testimonials.slice(0, 3).map((item) => ({
    id: item.id,
    quote: item.quote,
    authorName: item.authorName,
    authorDetail: item.authorDetail,
    initials: initialsOf(item.authorName),
    rating: item.rating,
    portrait: item.image,
    photo: item.image ?? spare[borrowed++] ?? null,
    isSample: item.isSample,
  }));

  // Slot 10: the same categories as plan cards, with the cake category highlighted in the middle.
  const cakeIndex = listedRows.findIndex((row) => row.category.defaultProductType === "cake");
  const middle = categories.length === 3 ? 1 : 0;
  const featuredId = (categories[cakeIndex] ?? categories[middle])?.id;
  const ordered = [...categories];
  if (ordered.length === 3 && cakeIndex !== -1 && cakeIndex !== 1) ordered.splice(1, 0, ...ordered.splice(cakeIndex, 1));
  const priceCategories: PriceCategory[] = ordered.map((category) => ({
    ...category,
    featured: category.id === featuredId,
    cta: { label: PRICES_COPY.seeAll(category.name), href: `/shop/${category.slug}` },
  }));

  // Slot 13: the small line says only what is true today.
  const payOnline = paymentsConfigured();
  const fulfilment =
    zones.length && pickupPoints.length ? CLOSING_COPY.note.deliveryOrPickup : zones.length ? CLOSING_COPY.note.deliveryOnly : pickupPoints.length ? CLOSING_COPY.note.pickupOnly : null;
  const closingNote = [fulfilment, payOnline ? CLOSING_COPY.note.paystack : null].filter(Boolean).join(" ") || null;

  // Slot 8: the third step names Paystack only where online payment is set up.
  const howSteps = HOW_IT_WORKS_COPY.steps.map((step, index) => (index === 2 && !payOnline ? { ...step, text: HOW_IT_WORKS_COPY.payStepNoOnlinePayment } : { ...step }));

  // Stored sections that have a slot on this page. The other slots have no stored text.
  const stored = {
    bestSellers: storedSection(home, "bestsellers"),
    menu: storedSection(home, "categories"),
    custom: storedSection(home, "custom"),
    gallery: storedSection(home, "gallery"),
    reviews: storedSection(home, "testimonials"),
    questions: storedSection(home, "faq"),
  };
  const customHeading = stored.custom.section?.heading.trim();
  const hero = heroText(home, payOnline);

  return (
    <MotionRoot>
      <Hero
        badge={hero.badge}
        heading={hero.heading}
        accent={hero.accent}
        lead={hero.lead}
        primary={{ label: or(home.hero.primaryCtaLabel, HERO_COPY.primary.label), href: isHref(home.hero.primaryCtaHref) ? home.hero.primaryCtaHref : HERO_COPY.primary.href }}
        secondary={{ label: or(home.hero.secondaryCtaLabel, HERO_COPY.secondary.label), href: isHref(home.hero.secondaryCtaHref) ? home.hero.secondaryCtaHref : HERO_COPY.secondary.href }}
        fan={fan}
        strip={strip}
      />
      {stored.bestSellers.hidden ? null : <BestSellers text={sectionText(stored.bestSellers.section, BEST_SELLERS_COPY)} products={bestSellers} />}
      <Numbers text={sectionText(undefined, NUMBERS_COPY)} cta={NUMBERS_COPY.cta} cards={numberCards} />
      {stored.menu.hidden ? null : <MenuCards text={sectionText(stored.menu.section, MENU_COPY)} categories={categories} />}
      {stored.custom.hidden ? null : (
        <CustomCakes
          {...(customHeading ? splitHeading(customHeading) : { title: CUSTOM_CAKES_COPY.title, titleDim: CUSTOM_CAKES_COPY.titleDim })}
          lead={or(stored.custom.section?.body, CUSTOM_CAKES_COPY.lead)}
          cta={sectionCta(stored.custom.section, CUSTOM_CAKES_COPY.cta)}
          steps={[...CUSTOM_CAKES_COPY.steps]}
        />
      )}
      <MoreFromMenu text={sectionText(undefined, MORE_COPY)} cta={MORE_COPY.cta} products={more} />
      {stored.gallery.hidden ? null : <GalleryBento text={sectionText(stored.gallery.section, GALLERY_COPY)} cta={sectionCta(stored.gallery.section, GALLERY_COPY.cta)} items={galleryCards} />}
      <HowItWorks text={sectionText(undefined, HOW_IT_WORKS_COPY)} steps={howSteps} picks={picks} openDays={openDays} stages={stages} />
      {stored.reviews.hidden ? null : (
        <Reviews
          text={sectionText(stored.reviews.section, REVIEWS_COPY)}
          testimonials={reviewCards}
          rating={{ average: rating.average, count: rating.count }}
          ratingLabels={REVIEWS_COPY.ratingLabels}
          noRating={REVIEWS_COPY.noRating}
        />
      )}
      <Prices text={sectionText(undefined, PRICES_COPY)} categories={priceCategories} />
      {stored.questions.hidden ? null : (
        <Questions
          text={sectionText(stored.questions.section, QUESTIONS_COPY)}
          links={[sectionCta(stored.questions.section, QUESTIONS_COPY.allQuestions), QUESTIONS_COPY.contact]}
          items={faqs.slice(0, 6).map((faq) => ({ id: faq.id, question: faq.question, answer: faq.answer }))}
        />
      )}
      <Occasions text={sectionText(undefined, OCCASIONS_COPY)} events={EVENT_TYPES.map((value) => ({ value, label: EVENT_TYPE_LABELS[value], href: `/custom-order?event=${value}` }))} />
      <Closing title={CLOSING_COPY.title} lead={CLOSING_COPY.lead} cta={CLOSING_COPY.cta} note={closingNote} />
    </MotionRoot>
  );
}
