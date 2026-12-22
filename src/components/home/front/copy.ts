/**
 * The default words of the home page, slot by slot, exactly as the owner's direction gives them.
 * `src/app/(site)/page.tsx` uses a stored value where staff have written one and these otherwise.
 * Sentence case, no dashes. Do not reword them here: change the direction first.
 */

/** Slot 1. */
export const HERO_COPY = {
  badge: "Baked to order",
  heading: "Cakes, small chops and drinks,",
  accent: "made fresh to order",
  lead: "Order from the menu or send us your own cake idea. Choose delivery or pickup, pick your date and pay online.",
  /** The same lead for a shop where online payment is not set up: it must not promise it. */
  leadNoOnlinePayment: "Order from the menu or send us your own cake idea. Choose delivery or pickup and pick your date.",
  primary: { label: "Shop the menu", href: "/shop" },
  secondary: { label: "Request a custom cake", href: "/custom-order" },
} as const;

/** Slot 2. */
export const BEST_SELLERS_COPY = {
  tag: "Best sellers",
  title: "Start with the best sellers",
  lead: "The items our team marks as best sellers. Each one is made for the date you choose.",
} as const;

/** Slot 3. The figures themselves are read from the database and the settings. */
export const NUMBERS_COPY = {
  tag: "The shop in numbers",
  title: "What you can order, and how soon",
  lead: "These figures are read from the menu and the delivery settings, so they are always current.",
  cta: { label: "See the menu", href: "/shop" },
  cards: {
    items: { label: "Items on the menu", description: "Cakes, small chops and drinks you can order today." },
    zones: { label: "Delivery areas", description: "The fee for your area is shown at checkout before you pay." },
    notice: { label: "Shortest notice", description: "Some items need longer. Each product page shows its own notice." },
    days: { label: "Days open each week", description: "Choose any open day when you check out." },
    pickup: { label: "Pickup points", description: "Collect your order yourself at no charge." },
  },
} as const;

/** Slot 4. */
export const MENU_COPY = {
  tag: "The menu",
  title: "Cakes, small chops and drinks",
  lead: "Order from one part of the menu or all three. Everything in one order arrives together.",
} as const;

/** Slot 5. */
export const CUSTOM_CAKES_COPY = {
  title: "Order a cake",
  titleDim: "made to your own design",
  lead: "Send us the occasion, the date and any photos you like. We reply with a quotation and you decide whether to go ahead.",
  cta: { label: "Request a custom cake", href: "/custom-order" },
  steps: [
    { title: "Send your idea", text: "Fill in the form with the occasion, the date, the size and any photos you have." },
    { title: "Get a quotation", text: "We reply with a price and what it covers. Ask for changes if you need them." },
    { title: "Accept and pay", text: "Accept the quotation online and pay the deposit to book your date." },
  ],
} as const;

/** Slot 6. */
export const MORE_COPY = {
  tag: "More to order",
  title: "More from the menu",
  lead: "Small chops for the party, drinks for the table and more cakes.",
  cta: { label: "See the full menu", href: "/shop" },
} as const;

/** Slot 7. */
export const GALLERY_COPY = {
  tag: "Gallery",
  title: "Photos from the gallery",
  lead: "Find a style you like and mention it when you order.",
  cta: { label: "Open the gallery", href: "/gallery" },
} as const;

/** Slot 8. */
export const HOW_IT_WORKS_COPY = {
  tag: "How it works",
  title: "Place an order in three steps",
  lead: "You can check out as a guest. It takes a few minutes.",
  steps: [
    { title: "Choose what you want", text: "Add items from the menu and pick the size and options for each." },
    { title: "Pick a date", text: "Choose delivery or pickup and a time window. You only see dates we can meet." },
    { title: "Pay and follow your order", text: "Pay online with Paystack. We email you at each stage until your order is ready." },
  ],
  /** Step 3 for a shop where online payment is not set up: the Paystack sentence is left out. */
  payStepNoOnlinePayment: "We email you at each stage until your order is ready.",
} as const;

/** Slot 9. The two tile labels are not in the direction: they name the two real figures. */
export const REVIEWS_COPY = {
  tag: "Reviews",
  title: "What customers have said",
  lead: "Written by customers after their orders.",
  ratingLabels: { average: "Average rating out of 5", count: "Customer reviews" },
  noRating: { title: "No ratings yet", text: "Customers can rate each order once it is delivered." },
} as const;

/** Slot 10. */
export const PRICES_COPY = {
  tag: "Prices",
  title: "Starting prices across the menu",
  lead: "The total at checkout is the amount you pay. The delivery fee depends on your area.",
  /** "See all cakes", "See all small chops", "See all drinks". */
  seeAll: (categoryName: string) => `See all ${categoryName.toLowerCase()}`,
} as const;

/** Slot 11. */
export const QUESTIONS_COPY = {
  tag: "Questions",
  title: "Questions people ask before ordering",
  lead: "If yours is not here, send us a message and we will answer.",
  allQuestions: { label: "All questions", href: "/faq" },
  contact: { label: "Contact us", href: "/contact" },
} as const;

/** Slot 12. */
export const OCCASIONS_COPY = {
  tag: "Occasions",
  title: "What people order cakes for",
  lead: "Pick an occasion to start a custom request.",
} as const;

/** Slot 13. The note is put together from the sentences that are true today. */
export const CLOSING_COPY = {
  title: "Order for the date you have in mind",
  lead: "Choose from the menu, or tell us what you would like made.",
  cta: { label: "Shop the menu", href: "/shop" },
  note: {
    deliveryOrPickup: "Delivery or pickup.",
    deliveryOnly: "Delivery.",
    pickupOnly: "Pickup.",
    paystack: "Pay online with Paystack.",
  },
} as const;
