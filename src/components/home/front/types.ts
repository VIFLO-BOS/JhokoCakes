import type { CategoryGlyph as GlyphName, MediaImage, ProductCardData } from "@/modules/catalog/types";

/**
 * Props for the fourteen slots of the home page. `src/app/(site)/page.tsx` resolves everything
 * (stored text or the default, which products, which figures) and passes plain data, so a
 * section only lays out what it is given. Prices are integer kobo: format with `formatMoney`.
 * Images are `MediaImage` objects: render with `MediaImg`.
 */

// ─────────────────────────────── Shared pieces ───────────────────────────────

/** A button or text link. */
export type Cta = { label: string; href: string };

/** The header of a section: the tag pill, the h2 and the lead under it. */
export type SectionText = { tag: string; title: string; lead: string };

/** A category as the hero strip shows it. */
export type CategoryLink = { id: string; slug: string; name: string; href: string; glyph: GlyphName };

/** A product row inside a category: slot 10 lists these under the price. */
export type CategoryProduct = {
  id: string;
  name: string;
  /** The product's page. */
  href: string;
  /** Lowest price in kobo. */
  minPrice: number;
  /** Highest price in kobo. Different from `minPrice` means the price reads "From ...". */
  maxPrice: number;
  image: MediaImage | null;
};

/** A category with what slots 4 and 10 show of it. Only categories with at least one listed product are passed. */
export type HomeCategory = CategoryLink & {
  /** Staff-written, up to 400 characters. May be empty. */
  description: string;
  /** Lowest starting price among the category's listed products, in kobo. Always above zero. */
  lowestPrice: number;
  /** A photograph of a product from this category (the first of its products that has one), or the category's own photograph. */
  image: MediaImage | null;
  /** The category's first six listed products, in the shop's default order. */
  products: CategoryProduct[];
};

// ─────────────────────────────── Slot 1: hero ───────────────────────────────

/** Slot 1, `hero.tsx`. The stored hero text, with the direction's strings where a field is empty. */
export type HeroProps = {
  /** The badge pill above the heading. */
  badge: string;
  /** First part of the h1. */
  heading: string;
  /** Second part of the h1, drawn in the same colour as the first. May be empty. */
  accent: string;
  lead: string;
  primary: Cta;
  secondary: Cta;
  /** The hero carousel: the first photograph of up to twelve different products, best sellers first, each opening its product. */
  fan: { id: string; image: MediaImage; name: string; href: string }[];
  /** The strip under the fan: up to three categories, in display order. */
  strip: CategoryLink[];
};

// ─────────────────────────────── Slot 2: best sellers ───────────────────────────────

/** Slot 2, `best-sellers.tsx`. Not rendered when `products` is empty. */
export type BestSellersProps = {
  text: SectionText;
  /** Up to three products in the shape `ProductCard` takes (it carries `shortDescription`). Flagged best sellers first, topped up with the most ordered. */
  products: ProductCardData[];
};

// ─────────────────────────────── Slot 3: the shop in numbers ───────────────────────────────

/** One stat card of slot 3. `value` and `suffix` go straight into `CountUp`. */
export type NumberCard = {
  key: "items" | "zones" | "notice" | "days" | "pickup";
  label: string;
  /** The figure, read from the database or settings. Always above zero. */
  value: number;
  /** Text set after the figure: "hr", " days" or "". */
  suffix: string;
  description: string;
};

/** Slot 3, `numbers.tsx`. Not rendered with fewer than three cards. */
export type NumbersProps = {
  text: SectionText;
  cta: Cta;
  /** Three or four cards. */
  cards: NumberCard[];
};

// ─────────────────────────────── Slot 4: the menu ───────────────────────────────

/** Slot 4, `menu.tsx`. One tall card per category, in display order. Not rendered when `categories` is empty. */
export type MenuCardsProps = {
  text: SectionText;
  categories: HomeCategory[];
};

// ─────────────────────────────── Slot 5: custom cakes ───────────────────────────────

/** Slot 5, `custom-cakes.tsx`. */
export type CustomCakesProps = {
  /** First line of the h3. */
  title: string;
  /** Second line of the h3, drawn dimmer. May be empty. */
  titleDim: string;
  lead: string;
  cta: Cta;
  /** The three stacking cards. */
  steps: { title: string; text: string }[];
};

// ─────────────────────────────── Slot 6: more from the menu ───────────────────────────────

/** A card of the drifting row in slot 6. */
export type MoreProduct = {
  id: string;
  name: string;
  /** The product's page. */
  href: string;
  /** Up to 240 characters. May be empty. */
  shortDescription: string;
  image: MediaImage | null;
  /** Lowest price in kobo: the chip. */
  minPrice: number;
  /** Highest price in kobo. Different from `minPrice` means the chip reads "From ...". */
  maxPrice: number;
  /** The author row. */
  categoryName: string;
  /** The mark at the top left of the photograph. */
  categoryGlyph: GlyphName;
};

/** Slot 6, `more.tsx`. Not rendered when `products` is empty. */
export type MoreFromMenuProps = {
  text: SectionText;
  cta: Cta;
  /** Up to ten of the most ordered products that slot 2 does not show, taken in turn from each category. */
  products: MoreProduct[];
};

// ─────────────────────────────── Slot 7: gallery ───────────────────────────────

/** A card of the gallery bento. */
export type GalleryCard = {
  id: string;
  image: MediaImage;
  /** The chip on the photograph: the label of the item's tag ("Weddings", "Cakes"). */
  tagLabel: string;
  /** The item's caption (a gallery item stores one line of text and no separate title). Falls back to the tag label. */
  title: string;
  /**
   * A short line written by staff for the paragraph under the title. A gallery item stores no such
   * line today, so this is always empty and the card shows no paragraph. It is never the
   * photograph's alt text: that stays on the image, for screen readers only.
   */
  description: string;
  /** True for seeded sample photographs: show the "Sample" badge. */
  isSample: boolean;
};

/** Slot 7, `gallery.tsx`. Not rendered when `items` is empty. */
export type GalleryBentoProps = {
  text: SectionText;
  cta: Cta;
  /** Five items (two wide, three narrow), or three, two or one when fewer are published. */
  items: GalleryCard[];
};

// ─────────────────────────────── Slot 8: how it works ───────────────────────────────

/** One weekday circle of the second panel in slot 8. */
export type OpenDay = {
  /** 0 is Sunday, 6 is Saturday. */
  day: number;
  /** "MON". */
  label: string;
  /** "Monday". */
  name: string;
  /** From the hours settings. */
  open: boolean;
};

/** Slot 8, `how-it-works.tsx`. */
export type HowItWorksProps = {
  text: SectionText;
  /** The three steps, in order: choose, pick a date, pay and follow. */
  steps: { title: string; text: string }[];
  /** Panel 1: up to three real products with a photograph. The count badge is `picks.length`. */
  picks: { id: string; name: string; image: MediaImage }[];
  /** Panel 2: the seven weekdays, Monday first. */
  openDays: OpenDay[];
  /** Panel 3: the stages the order tracker shows for a delivery, in order, with the tracker's own names. */
  stages: { key: string; label: string }[];
};

// ─────────────────────────────── Slot 9: reviews ───────────────────────────────

/** A testimonial of slot 9. */
export type ReviewCard = {
  id: string;
  quote: string;
  authorName: string;
  /** The detail line under the name. May be empty. */
  authorDetail: string;
  /** Up to two letters for the round button when there is no portrait. */
  initials: string;
  /** Whole stars, 1 to 5. */
  rating: number;
  /** The testimonial's own image: the round portrait button. */
  portrait: MediaImage | null;
  /**
   * The photograph card: the testimonial's own image, or a borrowed one when it has none. A borrowed
   * photograph is never a sample: it is a real gallery photograph or a product photograph, so the
   * card needs no "Sample" badge of its own.
   */
  photo: MediaImage | null;
  /** True for seeded samples: show the "Sample" badge. */
  isSample: boolean;
};

/** Slot 9, `reviews.tsx`. Not rendered when `testimonials` is empty. */
export type ReviewsProps = {
  text: SectionText;
  /** Up to three published testimonials. */
  testimonials: ReviewCard[];
  /** The shop's rating over approved product reviews. `count` 0 means no reviews yet: show `noRating` and no figure. */
  rating: { average: number; count: number };
  /** Labels for the two stat tiles when there are reviews. */
  ratingLabels: { average: string; count: string };
  /** What the two tiles say while there are no reviews. */
  noRating: { title: string; text: string };
};

// ─────────────────────────────── Slot 10: prices ───────────────────────────────

/** A plan card of slot 10. */
export type PriceCategory = HomeCategory & {
  /** True for the middle, highlighted card (Cakes). */
  featured: boolean;
  /** The full-width button: "See all cakes". */
  cta: Cta;
};

/** Slot 10, `prices.tsx`. Not rendered when `categories` is empty. */
export type PricesProps = {
  text: SectionText;
  /** In the order to draw them, the featured one in the middle when there are three. */
  categories: PriceCategory[];
};

// ─────────────────────────────── Slot 11: questions ───────────────────────────────

/** Slot 11, `questions.tsx`. Not rendered when `items` is empty. */
export type QuestionsProps = {
  text: SectionText;
  /** The two text links under the lead. */
  links: Cta[];
  /** Up to six questions staff marked for the home page. Answers are plain text; blank lines separate paragraphs. */
  items: { id: string; question: string; answer: string }[];
};

// ─────────────────────────────── Slot 12: occasions ───────────────────────────────

/** A tile of slot 12: one event type of the custom-order form. */
export type OccasionTile = {
  /** The form's value: wedding, birthday, anniversary, baby_shower, corporate, graduation, religious, other. */
  value: string;
  /** The form's own label for it. */
  label: string;
  /** Opens the custom-order form with this event chosen. */
  href: string;
};

/** Slot 12, `occasions.tsx`. */
export type OccasionsProps = {
  text: SectionText;
  events: OccasionTile[];
};

// ─────────────────────────────── Slot 13: closing card ───────────────────────────────

/** Slot 13, `closing.tsx`. */
export type ClosingProps = {
  title: string;
  lead: string;
  cta: Cta;
  /** The small line under the button, built from true facts only. Null when there is nothing to say. */
  note: string | null;
};
