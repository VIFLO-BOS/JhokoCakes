import { z } from "zod";
import { mediaImageSchema } from "@/modules/catalog/types";

/**
 * Staff-editable site content. Each key is one document in the `content` collection with
 * a `published` value (what visitors see) and an optional `draft` (what staff are working on).
 */

const image = mediaImageSchema.nullable().default(null);
const line = (max: number) => z.string().trim().max(max, `Keep this to ${max.toLocaleString("en-NG")} characters or fewer.`).default("");

// ── Homepage ────────────────────────────────────────────────────────────────

export const HOME_SECTION_KEYS = [
  "categories",
  "bestsellers",
  "signature",
  "custom",
  "small_chops",
  "drinks",
  "story",
  "testimonials",
  "gallery",
  "catering",
  "newsletter",
  "faq",
] as const;
export type HomeSectionKey = (typeof HOME_SECTION_KEYS)[number];

/** Each stored section by the name customers see on the home page. The home page shows six of them; the footer reads the newsletter one; the rest are kept from the earlier page. */
export const HOME_SECTION_LABELS: Record<HomeSectionKey, string> = {
  categories: "The menu",
  bestsellers: "Best sellers",
  signature: "Cakes feature",
  custom: "Custom cakes",
  small_chops: "Small chops collection",
  drinks: "Drinks collection",
  story: "Brand story",
  testimonials: "Reviews",
  gallery: "Gallery",
  catering: "Catering and events call-to-action",
  newsletter: "Newsletter sign-up",
  faq: "Questions",
};

export const homeSectionSchema = z.object({
  key: z.enum(HOME_SECTION_KEYS),
  enabled: z.boolean().default(true),
  eyebrow: line(60),
  heading: line(140),
  body: line(700),
  ctaLabel: line(40),
  ctaHref: line(200),
  image,
  /** Kept from the earlier home page; nothing reads it now. */
  productIds: z.array(z.string()).max(12).default([]),
  /** Kept from the earlier home page; nothing reads it now. */
  stats: z.array(z.object({ value: z.string().trim().max(20), label: z.string().trim().max(60) })).max(4).default([]),
});
export type HomeSection = z.infer<typeof homeSectionSchema>;

export const homeContentSchema = z.object({
  hero: z.object({
    eyebrow: line(60),
    /** The heading is written in two parts: each is one line of the h1, in the same colour. */
    heading: line(90),
    headingAccent: line(60),
    body: line(300),
    primaryCtaLabel: line(40),
    primaryCtaHref: line(200),
    secondaryCtaLabel: line(40),
    secondaryCtaHref: line(200),
    image,
  }),
  /** The home page shows its sections in a fixed order; the order stored here is not used. */
  sections: z.array(homeSectionSchema).max(HOME_SECTION_KEYS.length),
});
export type HomeContent = z.infer<typeof homeContentSchema>;

// ── Other pages ─────────────────────────────────────────────────────────────

export const aboutContentSchema = z.object({
  eyebrow: line(60),
  heading: line(140),
  intro: line(600),
  /** Plain text; blank lines separate paragraphs. */
  story: line(5000),
  image,
  secondaryImage: image,
  values: z.array(z.object({ title: z.string().trim().max(60), body: z.string().trim().max(300) })).max(6).default([]),
});
export type AboutContent = z.infer<typeof aboutContentSchema>;

export const announcementSchema = z.object({
  enabled: z.boolean().default(false),
  text: line(140),
  /** A page on this site ("/delivery") or a secure link elsewhere. Empty for no link. */
  href: z
    .string()
    .trim()
    .max(200, "Keep this to 200 characters or fewer.")
    .refine((value) => value === "" || /^\/(?!\/)/.test(value) || /^https:\/\//i.test(value), "Start with / for a page on this site, or https:// for another website.")
    .default(""),
});
export type Announcement = z.infer<typeof announcementSchema>;

export const footerContentSchema = z.object({
  blurb: line(300),
});
export type FooterContent = z.infer<typeof footerContentSchema>;

/** Editorial landing pages: /cakes, /small-chops, /drinks. */
export const collectionContentSchema = z.object({
  eyebrow: line(60),
  heading: line(140),
  intro: line(600),
  image,
  highlights: z.array(z.object({ title: z.string().trim().max(60), body: z.string().trim().max(240) })).max(4).default([]),
});
export type CollectionContent = z.infer<typeof collectionContentSchema>;

/** Policy and information pages. `body` is restricted Markdown: headings, paragraphs, lists, bold, links. */
export const policyContentSchema = z.object({
  title: line(120),
  body: z.string().trim().max(30000).default(""),
  /** True while the text is an unreviewed template. Shown as a notice to staff. */
  isDraftTemplate: z.boolean().default(true),
});
export type PolicyContent = z.infer<typeof policyContentSchema>;

export const contentSchemas = {
  home: homeContentSchema,
  about: aboutContentSchema,
  announcement: announcementSchema,
  footer: footerContentSchema,
  "collection:cakes": collectionContentSchema,
  "collection:small-chops": collectionContentSchema,
  "collection:drinks": collectionContentSchema,
  "policy:privacy": policyContentSchema,
  "policy:terms": policyContentSchema,
  "policy:delivery": policyContentSchema,
  "policy:refunds": policyContentSchema,
} as const;

export type ContentKey = keyof typeof contentSchemas;
export type ContentMap = {
  home: HomeContent;
  about: AboutContent;
  announcement: Announcement;
  footer: FooterContent;
  "collection:cakes": CollectionContent;
  "collection:small-chops": CollectionContent;
  "collection:drinks": CollectionContent;
  "policy:privacy": PolicyContent;
  "policy:terms": PolicyContent;
  "policy:delivery": PolicyContent;
  "policy:refunds": PolicyContent;
};
export const CONTENT_KEYS = Object.keys(contentSchemas) as ContentKey[];

export type ContentDoc = {
  key: ContentKey;
  published: unknown;
  draft: unknown | null;
  version: number;
  updatedAt: Date;
  updatedBy: string | null;
  publishedAt: Date | null;
};

// ── Collections of content items ────────────────────────────────────────────

export const testimonialSchema = z.object({
  id: z.string(),
  quote: z.string().trim().min(10, "Write the testimonial").max(600),
  authorName: z.string().trim().min(2).max(80),
  authorDetail: z.string().trim().max(80).default(""),
  rating: z.number().int().min(1).max(5).default(5),
  image,
  position: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
  isSample: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Testimonial = z.infer<typeof testimonialSchema>;
export const testimonialInputSchema = testimonialSchema.omit({ id: true, position: true, isSample: true, createdAt: true, updatedAt: true });
export type TestimonialInput = z.infer<typeof testimonialInputSchema>;

export const FAQ_GROUPS = ["ordering", "custom", "delivery", "payments", "products"] as const;
export type FaqGroup = (typeof FAQ_GROUPS)[number];
export const FAQ_GROUP_LABELS: Record<FaqGroup, string> = {
  ordering: "Ordering",
  custom: "Custom cakes",
  delivery: "Delivery and pickup",
  payments: "Payments and refunds",
  products: "Our products",
};

export const faqSchema = z.object({
  id: z.string(),
  question: z.string().trim().min(5, "Write the question").max(200),
  /** Plain text; blank lines separate paragraphs. */
  answer: z.string().trim().min(5, "Write the answer").max(2000),
  group: z.enum(FAQ_GROUPS).default("ordering"),
  /** Also shown in the short list on the homepage. */
  showOnHome: z.boolean().default(false),
  position: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Faq = z.infer<typeof faqSchema>;
export const faqInputSchema = faqSchema.omit({ id: true, position: true, createdAt: true, updatedAt: true });
export type FaqInput = z.infer<typeof faqInputSchema>;

export const GALLERY_TAGS = ["cakes", "weddings", "celebrations", "small-chops", "drinks", "behind-the-scenes"] as const;
export type GalleryTag = (typeof GALLERY_TAGS)[number];
export const GALLERY_TAG_LABELS: Record<GalleryTag, string> = {
  cakes: "Cakes",
  weddings: "Weddings",
  celebrations: "Celebrations",
  "small-chops": "Small chops",
  drinks: "Drinks",
  "behind-the-scenes": "Behind the scenes",
};

export const galleryItemSchema = z.object({
  id: z.string(),
  image: mediaImageSchema,
  caption: z.string().trim().max(160).default(""),
  tag: z.enum(GALLERY_TAGS).default("cakes"),
  position: z.number().int().min(0).default(0),
  isPublished: z.boolean().default(true),
  isSample: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type GalleryItem = z.infer<typeof galleryItemSchema>;
export const galleryItemInputSchema = galleryItemSchema.omit({ id: true, position: true, isSample: true, createdAt: true, updatedAt: true });
export type GalleryItemInput = z.infer<typeof galleryItemInputSchema>;

// ── Messages from visitors ──────────────────────────────────────────────────

export const contactMessageInputSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.email("Enter a valid email address").max(120),
  phone: z.string().trim().max(20).default(""),
  subject: z.string().trim().max(120).default(""),
  message: z.string().trim().min(10, "Tell us a little more").max(3000),
  /** Honeypot: real visitors leave this empty. */
  company: z.string().max(0).optional().default(""),
});
export type ContactMessageInput = z.infer<typeof contactMessageInputSchema>;

/**
 * What the server accepts from the contact form. A filled honeypot passes here, so the bot gets
 * the normal success answer and the message is dropped, instead of a field error that gives the
 * trap away. The browser keeps the strict schema, so a person whose autofill filled the hidden
 * field is told so rather than silently losing their message.
 */
export const contactMessageSubmissionSchema = contactMessageInputSchema.extend({
  company: z.string().optional().default("").catch("filled"),
});

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: "new" | "read" | "archived";
  createdAt: Date;
};

export type NewsletterSubscriber = {
  id: string;
  email: string;
  status: "subscribed" | "unsubscribed";
  /** SHA-256 of the unsubscribe token. */
  unsubscribeTokenHash: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
};
