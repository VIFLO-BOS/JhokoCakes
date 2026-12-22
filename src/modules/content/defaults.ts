import type { ContentMap, HomeSection, HomeSectionKey } from "@/modules/content/types";

/**
 * The words the site uses until staff write their own. Images are attached by the seed script.
 *
 * Nothing here states a fact about the business that we do not know (years trading, number of
 * customers, addresses): those are for the owner to add. Policies are marked as draft templates
 * (`isDraftTemplate`): the editor asks staff to review them, and visitors see only the policy text.
 */

function section(key: HomeSectionKey, values: Partial<HomeSection>): HomeSection {
  return { key, enabled: true, eyebrow: "", heading: "", body: "", ctaLabel: "", ctaHref: "", image: null, productIds: [], stats: [], ...values };
}

export const DEFAULT_CONTENT: ContentMap = {
  home: {
    hero: {
      eyebrow: "Baked to order",
      heading: "Cakes, small chops and drinks,",
      headingAccent: "made fresh to order",
      body: "Order from the menu or send us your own cake idea. Choose delivery or pickup, pick your date and pay online.",
      primaryCtaLabel: "Shop the menu",
      primaryCtaHref: "/shop",
      secondaryCtaLabel: "Request a custom cake",
      secondaryCtaHref: "/custom-order",
      image: null,
    },
    sections: [
      section("categories", { eyebrow: "The menu", heading: "Cakes, small chops and drinks", body: "Order from one part of the menu or all three. Everything in one order arrives together." }),
      section("bestsellers", { eyebrow: "Best sellers", heading: "Start with the best sellers", body: "The items our team marks as best sellers. Each one is made for the date you choose.", ctaLabel: "See all best sellers", ctaHref: "/shop?tag=bestseller" }),
      section("signature", {
        eyebrow: "Cakes",
        heading: "Cakes baked to order",
        body: "Each cake is baked to order and decorated on the morning it leaves the kitchen.",
        ctaLabel: "See all cakes",
        ctaHref: "/cakes",
      }),
      section("custom", {
        eyebrow: "Custom cakes",
        heading: "Order a cake made to your own design",
        body: "Send us the occasion, the date and any photos you like. We reply with a quotation and you decide whether to go ahead.",
        ctaLabel: "Request a custom cake",
        ctaHref: "/custom-order",
      }),
      section("small_chops", {
        eyebrow: "Small chops",
        heading: "Small chops for parties and events",
        body: "Mixed platters and packs, sized for a small gathering or a full hall.",
        ctaLabel: "See all small chops",
        ctaHref: "/small-chops",
      }),
      section("drinks", {
        eyebrow: "Drinks",
        heading: "Drinks, bottled cold",
        body: "Zobo, chapman, tigernut milk and fresh-pressed juices, bottled for your table or your event.",
        ctaLabel: "See all drinks",
        ctaHref: "/drinks",
      }),
      section("story", {
        eyebrow: "About us",
        heading: "About Jhoko Cakes",
        body: "We make cakes, small chops and drinks to order. Every order is prepared from scratch, in small batches, for the date you choose.",
        ctaLabel: "Read more about us",
        ctaHref: "/about",
      }),
      section("testimonials", { eyebrow: "Reviews", heading: "What customers have said", body: "Written by customers after their orders." }),
      section("gallery", { eyebrow: "Gallery", heading: "Photos from the gallery", body: "Find a style you like and mention it when you order.", ctaLabel: "Open the gallery", ctaHref: "/gallery" }),
      section("catering", {
        eyebrow: "Catering and events",
        heading: "Catering for weddings, parties and company events",
        body: "Tell us your guest count and we will put together cakes, small chops and drinks to match. We cater weddings, corporate events and milestone parties.",
        ctaLabel: "Plan your event",
        ctaHref: "/custom-order?event=corporate",
      }),
      section("newsletter", { heading: "Get news from the shop by email", body: "New cakes, seasonal menus and the occasional offer." }),
      section("faq", { eyebrow: "Questions", heading: "Questions people ask before ordering", body: "If yours is not here, send us a message and we will answer.", ctaLabel: "All questions", ctaHref: "/faq" }),
    ],
  },

  about: {
    eyebrow: "About us",
    heading: "We make every order fresh for the day you choose",
    intro: "We make cakes, small chops and drinks for birthdays, weddings, naming ceremonies, promotions and ordinary days at home.",
    story:
      "Everything we sell is made to order. Your cake is baked for you and not taken from a shelf, which is why we ask for some notice.\n\nWe keep the menu short so that we can do each item properly: sponge that stays moist, fillings made in our own kitchen, small chops fried on the day they are served, and drinks bottled fresh.\n\nIf you want a cake that is not on the menu, send a custom order request and describe what you have in mind. We reply with a quotation, adjust it with you, and then make it.",
    image: null,
    secondaryImage: null,
    values: [
      { title: "Made to order", body: "Nothing waits on a shelf. Your order is prepared for the day and time you choose." },
      { title: "Real butter and fresh fruit", body: "We use real butter, fresh fruit and fillings made in our own kitchen. Allergens are listed on every product." },
      { title: "A time window you choose", body: "You choose a delivery or pickup window at checkout, and we plan our day around it." },
    ],
  },

  announcement: { enabled: false, text: "", href: "" },

  footer: { blurb: "Cakes, small chops and drinks, made fresh to order for delivery or pickup." },

  "collection:cakes": {
    eyebrow: "Cakes",
    heading: "Cakes baked to order",
    intro: "Our cakes come in several sizes. Choose the flavour, filling and finish for each one. Add a message and we will pipe it by hand.",
    image: null,
    highlights: [
      { title: "Choose your size", body: "Most cakes come in 6, 8 and 10 inch sizes. For a large guest list, ask for tiers." },
      { title: "Choose the details", body: "Pick the flavour, filling, finish and colours, and add a message for the top." },
      { title: "A design that is not on the menu", body: "Send a custom order request with your idea and any photos you like. We reply with a quotation." },
    ],
  },
  "collection:small-chops": {
    eyebrow: "Small chops",
    heading: "Small chops for parties and events",
    intro: "Spring rolls, samosas, puff-puff and more, sold as mixed platters or by the pack. Prepared on the day of your event.",
    image: null,
    highlights: [
      { title: "Packs by piece count", body: "Each pack shows how many pieces are in it, so you can work out how much you need." },
      { title: "Fried on the day", body: "Small chops are fried on the day they are served and packed to travel." },
      { title: "Catering for an event", body: "Tell us how many guests you expect and we will put together a package with cakes and drinks." },
    ],
  },
  "collection:drinks": {
    eyebrow: "Drinks",
    heading: "Drinks, bottled cold",
    intro: "Zobo, chapman, tigernut milk and fresh-pressed juices, in single bottles and party packs.",
    image: null,
    highlights: [
      { title: "Bottled fresh", body: "Made in small batches and kept chilled until they reach you." },
      { title: "Singles and party packs", body: "Order one to try, or a pack for the whole table." },
      { title: "Add drinks to any order", body: "Add drinks to a cake or small chops order and receive them together." },
    ],
  },

  "policy:privacy": {
    title: "Privacy policy",
    isDraftTemplate: true,
    body: `## What we collect

When you place an order or create an account we collect your name, email address, phone number and, for deliveries, the delivery address. When you send a custom order request we also keep the details and any images you share.

We do not receive or store your card details. Payments are handled by our payment provider, Paystack.

## How we use it

- To prepare, deliver and support your order.
- To send you messages about your order: confirmation, status updates and receipts.
- To send marketing emails, only if you have asked for them. You can unsubscribe at any time.

## Who we share it with

Only the services that help us run the shop: our payment provider, our email delivery service, and our image storage provider. We do not sell your information.

## How long we keep it

Order and payment records are kept for as long as the law requires for financial records. You can ask us to delete your account; we will remove your profile, saved addresses and wishlist, and keep only the order records we are required to.

## Your rights

You can ask to see, correct or delete the personal information we hold about you. Contact us using the details on our contact page.`,
  },

  "policy:terms": {
    title: "Terms of service",
    isDraftTemplate: true,
    body: `## Orders

An order is confirmed when we receive payment (or the agreed deposit for a custom order). We prepare every order for the date and time window chosen at checkout.

## Prices and payment

Prices are shown in Nigerian naira. The total shown at checkout is the amount you pay. Payment is taken securely through Paystack.

## Custom orders

Custom orders are priced by quotation. A quotation is valid until the date shown on it. Accepting a quotation and paying the deposit confirms the order; the balance is due before delivery or pickup.

## Changes and cancellations

Because everything is made to order, please contact us as early as possible if you need to change or cancel. See our refund policy for what can be refunded and when.

## Allergens

Our kitchen handles wheat, eggs, milk, nuts and other allergens. Allergens are listed on each product, but we cannot guarantee that any product is free from traces.

## Delivery and pickup

We deliver to the areas listed on our delivery page, in the time window you choose. Please make sure someone is available to receive the order.`,
  },

  "policy:delivery": {
    title: "Delivery and pickup",
    isDraftTemplate: true,
    body: `## How it works

At checkout you choose delivery or pickup, then a date and a time window. The earliest date offered depends on what is in your cart: each product shows how much notice it needs.

## Delivery areas and fees

The areas we deliver to, with the fee and any minimum order for each, are listed below. Fees are confirmed at checkout before you pay.

## Pickup

Pickup is free. Bring your order number when you collect.

## On the day

You will receive an email when your order is being prepared and again when it is on its way or ready to collect. You can follow its progress at any time from the tracking link in your confirmation email.`,
  },

  "policy:refunds": {
    title: "Refunds and cancellations",
    isDraftTemplate: true,
    body: `## Cancelling an order

Contact us as soon as possible. Orders that have not yet gone into production can usually be cancelled and refunded in full. Once preparation has started, a refund may be partial or unavailable because ingredients and time have been committed.

## Custom orders

Deposits secure your date and cover design and ingredient costs. Whether a deposit can be refunded depends on how close the event is and how much work has been done.

## If something is wrong with your order

If your order arrives damaged or is not what you ordered, contact us on the day with a photo and your order number. We will put it right with a replacement, credit or refund.

## How refunds are paid

Refunds go back to the original payment method. Your bank may take a few working days to show it.`,
  },
};

/** Questions and answers seeded on first run. They describe how this shop's ordering actually works. */
export const DEFAULT_FAQS: { question: string; answer: string; group: "ordering" | "custom" | "delivery" | "payments" | "products"; showOnHome: boolean }[] = [
  {
    group: "ordering",
    showOnHome: true,
    question: "How far ahead do I need to order?",
    answer: "It depends on the product. Each product page shows how much notice it needs, and at checkout you can only choose dates we can meet. For custom cakes, please allow extra time: the custom order page shows the minimum notice.",
  },
  {
    group: "ordering",
    showOnHome: false,
    question: "Can I order without creating an account?",
    answer: "Yes. You can check out as a guest and track your order with the link in your confirmation email. Creating an account lets you save addresses, see past orders and reorder quickly.",
  },
  {
    group: "ordering",
    showOnHome: false,
    question: "Can I change my order after paying?",
    answer: "Contact us as soon as you can. We can usually change the delivery details or date if production has not started. Changes to the items themselves may need the order to be cancelled and placed again.",
  },
  {
    group: "custom",
    showOnHome: true,
    question: "How do custom cakes work?",
    answer: "Tell us about your event, describe the cake and share any photos you like through the custom order page. We reply with a quotation. When you accept it and pay the deposit, your date is booked. The balance is due before delivery or pickup.",
  },
  {
    group: "custom",
    showOnHome: false,
    question: "Can you copy a cake from a photo?",
    answer: "Share the photo and we will tell you what is possible. We will match the look as closely as we can, in the size and flavours you choose.",
  },
  {
    group: "delivery",
    showOnHome: true,
    question: "Do you deliver?",
    answer: "Yes, to the areas listed on our delivery page. You choose a date and time window at checkout, and the delivery fee is shown before you pay. Pickup is also available and is free.",
  },
  {
    group: "delivery",
    showOnHome: false,
    question: "How do I track my order?",
    answer: "Your confirmation email contains a private tracking link. You can also use the Track an order page with your order number and the email or phone number you ordered with.",
  },
  {
    group: "payments",
    showOnHome: true,
    question: "How can I pay?",
    answer: "You pay online through Paystack, by card, bank transfer or USSD. We never see or store your card details.",
  },
  {
    group: "payments",
    showOnHome: false,
    question: "What happens if my payment fails?",
    answer: "Nothing is charged, and your order is kept for a short while so you can try again from the link we email you. If money left your account but the order still shows as unpaid, contact us with your payment reference.",
  },
  {
    group: "products",
    showOnHome: true,
    question: "Do your products contain allergens?",
    answer: "Our kitchen handles wheat, eggs, milk, nuts and other allergens. Each product lists its allergens, but we cannot guarantee that anything is free from traces. If you have a serious allergy, please contact us before ordering.",
  },
  {
    group: "products",
    showOnHome: false,
    question: "How should I store my cake?",
    answer: "Storage advice is shown on each product page and depends on the frosting and filling. As a rule, keep cakes cool and out of direct sunlight, and bring them to room temperature before serving.",
  },
];
