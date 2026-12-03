# Jhoko Cakes — Architecture

| | |
|---|---|
| **Status** | Phase 1 (architecture and planning) complete. Awaiting approval. No implementation code exists yet. |
| **Date** | 1 December 2026 |
| **Companion document** | [ROADMAP.md](ROADMAP.md) — the phase-by-phase implementation plan |
| **Scope of this document** | How the platform is structured, where every kind of data lives, how money moves, and the decisions behind each choice |

This document is the reference for every later phase. Each phase starts by re-reading the sections it touches, and any change to a decision recorded here is made in this file first.

---

## 0. Decisions that need your approval

Everything in this document is decided unless listed here. These are the choices where your answer changes what gets built, each with the default I will use if you simply reply "approved".

| # | Decision | Default | Why it matters |
|---|---|---|---|
| A1 | Where login accounts are stored | **PostgreSQL** (customer *profiles* and addresses stay in MongoDB, as the brief says) | Lets every order point at a real account row with a database-enforced link. See [§12.1](#121-where-identity-lives). |
| A2 | PostgreSQL host | **Neon** (free tier to start) | Serverless Postgres with built-in connection pooling; works with Vercel. Supabase is the alternative. |
| A3 | Vercel plan | **Pro** for production | Vercel's free Hobby plan is for non-commercial use and runs scheduled jobs at most once a day (to be confirmed against Vercel's current terms in Phase 2). A shop taking payments needs Pro. Development and preview can run on Hobby. |
| A4 | Guest checkout | **Allowed** | The brief lists guest carts and `/track-order`. Forcing sign-up before paying loses bakery orders. |
| A5 | Coupons stored in | **PostgreSQL** (the brief does not assign them) | Usage limits must be counted inside the same transaction that creates the order. |
| A6 | Tax (VAT) | **Off** — prices shown are final | Configurable later in settings (off / included in price / added at checkout). I need to know how Jhoko Cakes handles VAT. |
| A7 | Custom-order deposit | **50%**, configurable per quotation | Balance due before dispatch or pickup. |
| A8 | TypeScript version | **6.0.3**, not 7.0.2 | Verified today: the lint toolchain (`typescript-eslint`) only supports TypeScript below 6.1. |
| A9 | Typefaces | **Fraunces** (headings) + **Instrument Sans** (body) | Final choice depends on one check in Phase 2: both must contain the naira sign (₦). Inter is the known-good fallback for body text. |
| A10 | MongoDB Atlas Free Tier in production | **Yes to start**, with a nightly export job | The free tier has no built-in backups. See [§22.3](#223-mongodb-atlas-free-tier-limits). |

Inputs I need from you before specific phases are listed in [§24](#24-inputs-needed-from-the-business).

---

## 1. Repository assessment

**Finding: there is no existing repository.** No Jhoko Cakes folder, code, or brand assets exist on this machine. This is a greenfield build.

| Item | Result |
|---|---|
| Existing framework and dependencies | None. The project folder `C:\Users\user\JhokoCakes` was created in this phase and contains only this document and the roadmap. |
| Existing files to review | None. |
| Reusable components | None in-repo. The components that will be built once and reused everywhere are listed in [§16.6](#166-shared-components). |
| Brand assets (logo, photography, product list) | None found. The only supplied asset is the product card reference image. |
| Local tooling | Node 24.12.0, npm 11.12.1, pnpm 11.9.0, git 2.56, Docker 29.1.3 (installed; the Docker daemon was not running when inspected). |

Consequences:

- Phase 2 scaffolds the project from an empty folder; nothing needs migrating.
- The catalogue will be seeded with sample bakery products that are clearly marked as samples. Real products, prices, and photographs replace them through the admin dashboard before launch. No Nike or Cafenza content is used anywhere.

---

## 2. Design reference study

Both Cafenza pages were loaded in a real browser at 1440px and 390px, scrolled to trigger their animations, screenshotted, and measured from computed styles. The product card reference was studied from the supplied image.

### 2.1 What Cafenza actually does

| Aspect | Measured |
|---|---|
| Page background | `#F8F7F5` (warm off-white). Dark ink `#150D07`. Heading brown `#331600`. One accent, forest green `#0A5C35`. Tan panel and hairline colour `rgba(163,136,96,0.4)`. |
| Typography | Headings in Alan Sans 600: H1 68px, line-height 1.2, tracking −0.04em; H2 48px. Body in Inter Display 16px, line-height 1.4. Title Case throughout. |
| Navigation | Fixed, 77px tall, made of three floating pills on a transparent bar: logo pill (left), link pill (centre), dark call-to-action pill with an icon (right). On mobile: logo pill plus a single menu button. |
| Section heading | A small label centred between two hairline rules, then a two-line centred heading. Used for every section. |
| Media | Large photographs with 12px corners. Many carry an inset 1px hairline frame a few pixels inside the edge. |
| Buttons | Fully rounded pills. Primary: dark fill, light text, leading icon. Secondary: 1px outline. On mobile they stack full-width. |
| Homepage flow | Hero (text over soft background, then a full-bleed photograph) → highlights as sticky cards that stack and widen while scrolling → heritage (image + text + three statistics) → four-item menu preview → feature section → testimonial (photo left, tan quote panel right, previous/next buttons) → call-to-action band → gallery → journal → FAQ accordion → footer. |
| Menu page | Centred title between rules, wide rounded hero image, then two columns: a **sticky left rail** (350px wide, pinned 120px from the top) of category buttons with icons, the active one filled; on the right, a category label with a rule and a two-column grid of image cards. |
| Menu item card | An outer frame (1px tan border, 12px radius, 12px padding) around a photograph with a dark gradient; name and price overlaid in white. |
| Mobile menu | Category buttons stack vertically at the top and scroll away. Cards become one column and reveal a description. |
| Motion | Fade-and-rise on scroll, sticky stacking, slow-floating decorative coffee beans. |

### 2.2 What we take, change, and leave

| Cafenza pattern | Jhoko Cakes treatment |
|---|---|
| Floating pill navigation | **Adopt.** Logo pill, link pill, and a right-hand cluster with cart and account. Collapses to logo + cart + menu button on mobile. |
| Label-between-rules section heading | **Adopt** as the single `SectionHeading` component. |
| Large photography with inset hairline frame | **Adopt** for hero, story, and gallery media. |
| Sticky left category rail on the menu | **Adopt** on desktop. |
| Stacked category buttons on mobile | **Change.** They scroll off-screen and cost a full screen of height. We use sticky, horizontally scrollable pills with a clear active state, as the brief requires. |
| Overlay menu card (name over photo) | **Replace** with the supplied product card. It is a mandatory reference and carries a description, price, and purchase action, which an overlay card cannot. |
| Sans-serif headings in Title Case | **Change** to an editorial serif in sentence case, per the brief. |
| Green accent | **Replace** with the Jhoko palette (champagne accent on ivory and deep brown). |
| Sticky stacking highlight cards | **Adapt** once, for the "signature cakes" section, with a static fallback when the visitor prefers reduced motion. |
| Floating decorative objects | **Leave out.** The brief asks for restraint in animation. |
| Journal/blog | **Leave out.** Not in the brief. |
| Split testimonial with photo | **Adopt.** |

### 2.3 Product card reference

Measured from the supplied image (roughly 410 × 567px):

| Part | Reference | Jhoko Cakes |
|---|---|---|
| Container | White, ~28px radius, soft wide shadow, ~10px padding | Same. White on the ivory page. |
| Image | Top ~60% of the card, ~22px radius, roughly square | Same. 1:1 crop by default, focal-point aware. |
| Badge, top-left | Frosted dark pill, white text ("Best Seller") | Same. Values: Bestseller, New, Limited, Sold out. One badge at most. |
| Badge, top-right | White circle with a brand mark | Ivory circle with the product's category glyph (cake, small chops, drink) or the Jhoko monogram. |
| Carousel dots | Four dots, bottom-centre, active one brighter | Same. Shown only when a product has more than one image. |
| Title | Bold sans, ~20px, near-black | Sans 600 in Espresso. Kept sans-serif to stay faithful to the reference; serif is reserved for section headings. |
| Tagline | ~16px, mid-grey | Cocoa. One line. |
| Description | ~14px, lighter grey, two lines | Muted brown, clamped to two lines. |
| Price | Light grey pill, bold figure | Soft Blush pill. Shows `₦25,000`, or `From ₦25,000` when variants differ in price. |
| Action | Black pill, white label, white circle with a north-east arrow | Deep Brown pill, ivory label, ivory circle with the arrow. The label depends on the product: **Order now** (adds the default configuration and opens the cart drawer), **Customise** (opens the product page, for products with required choices), **Request quote** (quote-only items). |

The card adapts to its own width, not the screen's, using CSS container queries: below 280px of card width the price pill and the action button stack, each full-width. See [§17](#17-responsive-strategy).

---

## 3. System overview

```
                         ┌──────────────────────────────────────┐
   Customers ───────────▶│          Next.js application         │◀─────────── Admin staff
   (browser, 250px+)     │        (one deployment on Vercel)     │             (browser)
                         │                                      │
                         │  Pages and layouts (server-rendered) │
                         │  Server Actions  (our own UI's writes)│
                         │  Route Handlers  (webhooks, cron, auth)│
                         │  Domain modules  (pricing, checkout…) │
                         └───┬───────────┬───────────┬──────────┘
                             │           │           │
              ┌──────────────▼──┐  ┌─────▼────────┐  │   ┌────────────┐
              │  MongoDB Atlas  │  │  PostgreSQL  │  ├──▶│  Paystack  │ payments, refunds
              │  catalogue,     │  │  orders,     │  │   └────────────┘
              │  content, carts,│  │  payments,   │  │   ┌────────────┐
              │  profiles,      │  │  quotations, │  ├──▶│ Cloudinary │ images
              │  settings       │  │  accounts    │  │   └────────────┘
              └─────────────────┘  └──────────────┘  │   ┌────────────┐
                                                     └──▶│   Resend   │ email
                                                         └────────────┘
```

### 3.1 Principles

1. **One application.** A modular Next.js app holds the storefront, the customer account area, the admin dashboard, and all business logic. There is no separate backend service, queue server, or cache server. Each of those would add hosting cost and failure modes that a single bakery's volume does not justify.
2. **The server decides every price.** The browser sends *what* the customer chose (product, variant, options, quantity). It never sends an amount that the server uses.
3. **PostgreSQL is the record of money.** Anything that must still be true in five years — what was ordered, at what price, what was paid and refunded — lives in PostgreSQL with foreign keys and transactions.
4. **MongoDB is the record of the shop window.** Products, options, content, and settings change shape often and are read far more than written. They live in MongoDB.
5. **Orders are self-contained.** An order copies everything it needs at the moment of purchase. It never depends on a product still existing.
6. **Every external side effect is retryable and safe to repeat.** Emails, stock changes, and payment-provider calls go through a durable queue table and are written so that running them twice does no harm.
7. **Nothing is faked.** Every button performs its action, every table shows real data, and no dashboard number is invented. Where a third-party account is not yet connected, the feature reports that plainly instead of pretending to work.

---

## 4. Technology decisions

### 4.1 Versions

Checked against the npm registry on 1 December 2026.

| Technology | Version | Notes |
|---|---|---|
| Next.js (App Router) | 16.4.x | Requires Node ≥ 20.9. |
| React | 19.3.x | |
| TypeScript | **6.0.3** | Not 7.0.2. `typescript-eslint` declares support for `>=4.8.4 <6.1.0`. Revisit when it supports 7. |
| Tailwind CSS | 4.3.x | CSS-first configuration; design tokens declared with `@theme`. |
| shadcn/ui | CLI 4.x | Components are copied into the repo and restyled to our tokens. Initialised with **Radix** primitives. |
| Radix UI | `radix-ui` 1.8.x | |
| Framer Motion | 14.x | Published as both `framer-motion` and `motion` at the same version. We install `motion` and import from `motion/react`. |
| Lucide React | 1.x | |
| React Hook Form | 7.92.x | With `@hookform/resolvers` 7.x, which supports Zod 4. |
| Zod | 4.6.x | One schema per input, shared by form and server. |
| Better Auth | 1.7.x | Declares support for Next 16, Prisma 7, and MongoDB driver 7. |
| Prisma + `@prisma/client` | **7.10.1**, pinned exactly | npm's `latest` tag for `prisma` currently points at `8.0.0-rc.36`, a release candidate, while `@prisma/client` is at 7.10.1 and Better Auth supports up to Prisma 7. Pinning avoids installing mismatched versions. |
| PostgreSQL driver | `pg` 8.x through `@prisma/adapter-pg` 7.10.1 | Works with any PostgreSQL host. |
| MongoDB driver | `mongodb` 7.9.x | Native driver. See [§4.2](#42-choices-between-alternatives). |
| Cloudinary | `cloudinary` 2.11.x (server only) | Used to sign uploads and verify assets. No client SDK. |
| Paystack | REST API through our own typed client | No SDK dependency. |
| Email | `resend` 6.x | Templates as React components. |
| Charts | `recharts` 3.x through shadcn's chart component | Admin dashboard only; never loaded on public pages. |
| Tests | Vitest 5.x, Playwright 1.65.x | |
| Package manager | pnpm 11 | |
| Runtime | Node 24 | |

My training predates Next.js 16.4, Prisma 7.10, and Better Auth 1.7. Phase 2 begins by reading the current documentation for the three APIs most likely to have moved: Next.js caching and request interception, Prisma configuration, and Better Auth's admin plugin.

### 4.2 Choices between alternatives

| Question | Decision | Reason |
|---|---|---|
| MongoDB native driver or Mongoose? | **Native driver** | We already validate with Zod. Mongoose would add a second schema layer describing the same data, plus weight on every cold start. Database-level validation still exists: each collection gets a `$jsonSchema` validator and its indexes from a sync script kept in the repo. |
| Server Actions or a REST API? | **Server Actions** for everything our own UI does; **Route Handlers** only for callers we do not control (Paystack webhooks, scheduled jobs, the Better Auth handler) | No public API means no customer data can leak through one. |
| Client state library? | **None** | The cart lives on the server. The client uses React's `useOptimistic` and `useTransition`. Drawer open/closed state is a small React context. |
| Data-fetching library? | **None** | Server Components fetch on the server. |
| Carousel library? | **None** | CSS scroll-snap plus a small script for the indicator dots. Less JavaScript, native touch behaviour. |
| Table library? | **None** | Admin tables are server-rendered and driven by the URL (search, filters, page). They turn into stacked cards on small screens. |
| Rate limiting store? | **PostgreSQL table** | Avoids adding Redis. Limited endpoints are low-volume. Upgrade path: Upstash Redis. |
| Background jobs? | **Outbox table + Next.js `after()` + Vercel Cron** | No worker to host. See [§8.3](#83-the-outbox). |
| Paystack popup or redirect? | **Redirect** | No third-party script on our pages, a simpler security policy, and it behaves better on weak connections. |
| Search engine? | **MongoDB text index** with a prefix-match fallback | A bakery catalogue is hundreds of items, not millions. Atlas Search can be added later without changing the interface. |
| PDF receipts? | **Print stylesheet** on a receipt page | The browser prints or saves as PDF. No PDF library. |

### 4.3 Technologies deliberately not used

Redis, a message broker, a separate API server, GraphQL, a headless CMS, Redux or Zustand, TanStack Query, Mongoose, a search service, and a PDF library. Each can be added later behind an existing interface if volume demands it.

---

## 5. Project structure

```
JhokoCakes/
├─ ARCHITECTURE.md
├─ ROADMAP.md
├─ docker-compose.yml           Local PostgreSQL and MongoDB (single-node replica set)
├─ prisma/
│  ├─ schema.prisma
│  └─ migrations/
├─ scripts/                     create-admin, seed, sync-mongo-indexes, backup-mongo
├─ src/
│  ├─ app/
│  │  ├─ (site)/                Public pages: home, shop, product, about, gallery, contact, policies
│  │  ├─ (checkout)/            cart, checkout, order-confirmation, track-order (reduced chrome)
│  │  ├─ (auth)/                login, register, forgot-password, reset-password, verify-email
│  │  ├─ (account)/account/     Customer dashboard
│  │  ├─ (admin)/admin/         Admin dashboard
│  │  ├─ api/
│  │  │  ├─ auth/[...all]/      Better Auth handler
│  │  │  ├─ webhooks/paystack/  Signed webhook receiver
│  │  │  └─ cron/[job]/         Scheduled jobs (secret-protected)
│  │  ├─ sitemap.ts  robots.ts  manifest.ts
│  │  └─ layout.tsx  not-found.tsx  error.tsx
│  ├─ components/
│  │  ├─ ui/                    shadcn primitives, restyled
│  │  ├─ brand/                 SectionHeading, FramedMedia, ArrowButton, PricePill, Logo
│  │  ├─ product/               ProductCard, ProductGallery, OptionControls, QuantityStepper
│  │  ├─ layout/                SiteNav, SiteFooter, AccountShell, AdminShell
│  │  └─ data/                  ResponsiveTable, StatusBadge, EmptyState, Pagination
│  ├─ modules/                  Business logic, one folder per domain (server-only by default)
│  │  ├─ catalog/               products, categories, search
│  │  ├─ pricing/               the pricing engine (pure functions)
│  │  ├─ cart/
│  │  ├─ scheduling/            lead times, slots, cut-offs, delivery zones
│  │  ├─ checkout/              order creation orchestration
│  │  ├─ orders/                state machine, queries, admin operations
│  │  ├─ payments/              provider interface, Paystack adapter, verification, refunds
│  │  ├─ promotions/            coupons
│  │  ├─ custom-orders/         inquiries and quotations
│  │  ├─ customers/  reviews/  inventory/  cms/  notifications/  analytics/
│  ├─ server/                   Cross-cutting infrastructure
│  │  ├─ db/                    Prisma client, Mongo client, typed collections
│  │  ├─ auth/                  Better Auth config, session helpers, permission map
│  │  ├─ outbox/                dispatcher and handlers
│  │  ├─ email/  media/  rate-limit/
│  │  ├─ action.ts              Wrapper every Server Action goes through
│  │  ├─ env.ts                 Validated environment variables
│  │  └─ logger.ts
│  ├─ lib/                      Small shared helpers safe for the browser (money, dates, class names)
│  └─ styles/globals.css        Design tokens
└─ tests/
   ├─ unit/  integration/  e2e/
```

### 5.1 Rules that keep this maintainable

- **Route files stay thin.** A page or action parses its input, calls one module function, and renders or returns the result. No database query is written inside `app/`.
- **Each module exposes a small public surface** through its `index.ts`: queries, commands, and Zod schemas. Other modules import only from that file.
- **Server-only code is marked.** Every file in `modules/` and `server/` imports `server-only`, so an accidental import from a client component fails the build rather than leaking code.
- **Every Server Action goes through one wrapper** (`server/action.ts`) that, in order: checks the rate limit, loads the session, checks the permission, validates input with Zod, runs the handler, and maps errors to a typed result `{ ok: true, data } | { ok: false, code, message, fieldErrors }`. An action cannot skip authorisation by forgetting it.
- **Money never appears as a floating-point number.** See [§9.1](#91-money).

---

## 6. Route structure

All routes in the brief are implemented. A few are added because flows the brief requires cannot work without them; they are marked **added**.

### 6.1 Public — `(site)` layout: full navigation and footer

| Route | Purpose | Rendering |
|---|---|---|
| `/` | Homepage, assembled from content sections | Cached; refreshed when content or products change |
| `/shop` | Full menu: all categories, search, filters, sorting | Cached shell; results respond to the URL |
| `/shop/[category]` | One category with the same tools | Same |
| `/cakes`, `/small-chops`, `/drinks` | Editorial landing page for each collection: story, featured products, grid, collection FAQ, link into `/shop/[category]` | Cached |
| `/product/[slug]` | Product detail | Cached; live availability loads separately |
| `/custom-order` | Custom Order Studio | Static shell + interactive form |
| `/about`, `/gallery`, `/contact`, `/faq`, `/delivery`, `/privacy`, `/terms` | Content pages | Cached |
| `/quote/[token]` — **added** | Customer views, accepts, or declines a quotation | Dynamic, not indexed |

`/cakes` and `/shop/cakes` show different content (editorial page versus filterable listing), so both are indexable without duplicating each other.

### 6.2 Purchase flow — `(checkout)` layout: logo, progress, no distractions

| Route | Purpose |
|---|---|
| `/cart` | Full cart |
| `/checkout` | Contact, fulfilment, schedule, review |
| `/order-confirmation` | Verifies payment with Paystack on load and shows success, pending, or failed |
| `/track-order` | Look up an order by number and email or phone, or by a private link |
| `/pay/[orderId]` — **added** | Retry or complete payment (also used for balances on deposit orders) |

### 6.3 Authentication — `(auth)` layout

`/login`, `/register`, and — **added** — `/forgot-password`, `/reset-password`, `/verify-email`.

### 6.4 Customer account — `(account)` layout: signed-in customers only

| Route | Purpose |
|---|---|
| `/account` | Overview: latest order, upcoming orders, quick links |
| `/account/orders`, `/account/orders/[orderId]` | History, detail, tracking timeline, payments, reorder, review prompts |
| `/account/profile` | Name, phone, password, email preferences |
| `/account/addresses` | Saved addresses |
| `/account/wishlist` | Saved products |
| `/account/custom-orders` — **added** | The customer's custom requests and quotations |
| `/account/payments` — **added** | Payment history (the brief lists it as a dashboard feature) |
| `/account/notifications` — **added** | Notification centre |

### 6.5 Admin — `(admin)` layout: staff roles only, never indexed

`/admin` (overview), `/admin/orders`, `/admin/orders/[id]`, `/admin/orders/[id]/receipt`, `/admin/custom-orders`, `/admin/custom-orders/[id]`, `/admin/quotations/[id]`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/categories`, `/admin/customers`, `/admin/customers/[id]`, `/admin/payments`, `/admin/payments/reconciliation`, `/admin/inventory`, `/admin/promotions`, `/admin/reviews`, `/admin/content` (homepage, banners, gallery, testimonials, FAQs, brand), `/admin/settings` (business, hours, delivery, order preparation, payments, notifications, policies), `/admin/team`.

### 6.6 Machine endpoints

| Endpoint | Caller | Protection |
|---|---|---|
| `/api/auth/*` | Our own forms, through Better Auth | Better Auth's own protections |
| `/api/webhooks/paystack` | Paystack | HMAC signature, see [§10.5](#105-webhooks) |
| `/api/cron/[job]` | Vercel Cron | Shared secret in the `Authorization` header |

---

## 7. Data architecture

### 7.1 Which database owns what

| Data | Database | Reason |
|---|---|---|
| Products, categories, variants, option groups, product metadata | MongoDB | Nested, varied by product type, read-heavy |
| Customer profiles, addresses, wishlists | MongoDB | As the brief specifies |
| Carts | MongoDB | Short-lived documents that expire automatically |
| Reviews, gallery, homepage and page content, testimonials, FAQs | MongoDB | Content |
| Custom order inquiries (brief, images, conversation) | MongoDB | Free-form, document-shaped |
| Inventory items and movements, stock holds | MongoDB | As the brief specifies |
| Business settings, delivery zones, time slots, closures | MongoDB | Configuration |
| In-app notifications, newsletter subscribers, contact messages | MongoDB | Low-stakes, document-shaped |
| **Orders, order items, customisation snapshots** | PostgreSQL | Financial record |
| **Payments, payment events, refunds, reconciliation** | PostgreSQL | Financial record |
| **Order status history, delivery records** | PostgreSQL | Audit trail tied to orders |
| **Quotations, quotation items, revisions** | PostgreSQL | Priced commitments that become orders |
| **Coupons and redemptions** *(A5)* | PostgreSQL | Usage limits need transactional counting |
| **Accounts, sessions, roles** *(A1)* | PostgreSQL | See [§12.1](#121-where-identity-lives) |
| **Outbox, audit log, rate-limit counters** | PostgreSQL | Must commit atomically with the data they describe |

Images are never stored in either database. Both hold only Cloudinary identifiers and metadata.

### 7.2 MongoDB collections

Identifiers are MongoDB `ObjectId`s, exposed to the rest of the system as strings. Every document carries `createdAt` and `updatedAt`. Every collection has a `$jsonSchema` validator that mirrors its Zod schema.

| Collection | Key fields | Indexes |
|---|---|---|
| `categories` | `slug`, `name`, `description`, `image`, `glyph`, `position`, `isActive`, `seo` | unique `slug`; `position` |
| `products` | See [§7.3](#73-the-product-document) | unique `slug`; `{status, categoryId, position}`; `{status, type}`; `{status, minPrice}`; `{status, publishedAt}`; `{status, salesCount}`; `{status, "badges.bestseller"}`; text index over name, tagline, tags |
| `optionTemplates` | Reusable option groups ("Cake flavours", "Bottle sizes") that admins attach to products | unique `key` |
| `customerProfiles` | `userId` (the PostgreSQL account id), `phone`, `addresses[]` (max 10), `marketingOptIn`, `adminNotes[]` | unique `userId` |
| `wishlists` | `userId`, `items[{productId, addedAt}]` | unique `userId` |
| `carts` | `userId` or `guestTokenHash`, `items[]`, `couponCode`, `fulfilmentDraft`, `expiresAt` | unique partial `userId`; unique partial `guestTokenHash`; TTL on `expiresAt` |
| `stockHolds` | `checkoutKey`, `orderId`, `lines[{productId, variantId, qty}]`, `status` (held, committed, released), `expiresAt` | unique `checkoutKey`; `{status, expiresAt}` |
| `reviews` | `productId`, `userId`, `orderId`, `rating`, `title`, `body`, `status` (pending, approved, rejected), `adminReply` | unique `{userId, productId}`; `{productId, status, createdAt}` |
| `inquiries` | See [§11](#11-custom-order-studio) | unique `reference`; `{status, createdAt}`; `userId`; `eventDate` |
| `gallery` | `image`, `caption`, `tag`, `position`, `isPublished` | `{isPublished, position}` |
| `testimonials`, `faqs` | Content with `position` and `isPublished`; FAQs also carry a `group` | `{isPublished, position}` |
| `content` | One document per key (`home`, `about`, `announcement`, `footer`, `policy:privacy`, …) with `draft`, `published`, `version`, `updatedBy` | unique `key` |
| `settings` | One document per key (`business`, `hours`, `orderPreparation`, `payments`, `tax`, `notifications`) | unique `key` |
| `deliveryZones` | `name`, `areas[]`, `fee`, `minOrder`, `freeDeliveryAbove`, `sameDayAllowed`, `isActive`, `position` | `{isActive, position}` |
| `timeSlots` | `method` (delivery, pickup), `dayOfWeek`, `start`, `end`, `capacity`, `isActive` | `{method, dayOfWeek}` |
| `closures` | `date`, `reason`, `appliesTo` | unique `date` |
| `pickupLocations` | `name`, `address`, `instructions`, `isActive` | — |
| `inventoryItems` | `name`, `unit`, `onHand`, `reorderLevel`, `costPerUnit`, `supplier` | `name` |
| `inventoryMovements` | `itemId`, `delta`, `reason`, `note`, `by`, `at` | `{itemId, at}` |
| `notifications` | `userId`, `type`, `title`, `body`, `href`, `readAt` | `{userId, createdAt}`; TTL 90 days |
| `newsletterSubscribers` | `email`, `status`, `unsubscribeTokenHash` | unique `email` |
| `contactMessages` | `name`, `email`, `phone`, `message`, `status` | `{status, createdAt}` |

### 7.3 The product document

One shape serves cakes, small chops, and drinks. The differences between them are data, not code: which variants and option groups a product has.

```
product
├─ slug, name, tagline, shortDescription, description
├─ type                 "cake" | "small_chops" | "drink" | "other"
├─ categoryId, categorySlug
├─ status               "draft" | "published" | "archived"
├─ images[]             { publicId, width, height, alt, dominantColour }
├─ variants[]           { id, label, sku, price, attributes, stock, isDefault, isActive }
│                         attributes: sizeInches, servings, tiers, pieces, trayCount,
│                                     guests, volumeMl, packSize   (whichever apply)
├─ optionGroups[]       { id, key, label, kind, required, min, max, maxLength,
│                         appliesToVariantIds, choices[] }
│                         kind: "single" | "multi" | "text" | "colour" | "image" | "number"
│                         choice: { id, label, priceDelta, priceMode, swatch, isDefault, isActive }
│                         priceMode: "flat" | "per_unit" | "percent"
├─ minPrice             Lowest active variant price (kept in sync on save; used for sorting and "From ₦…")
├─ badges               { bestseller, isNew, featured, limited }
├─ availability         { mode, lowStockThreshold, leadTimeHours, sameDayEligible,
│                         minQty, maxQty, qtyStep, availableFrom, availableUntil }
│                         mode: "made_to_order" | "stocked" | "unavailable"
├─ fulfilment           { pickup, delivery, excludedZoneIds[] }
├─ ingredients[], allergens[], dietaryTags[], storageNote
├─ relatedProductIds[], boughtTogetherIds[]
├─ quoteOnly            true for items sold only through quotation
├─ rating               { average, count }       derived, rebuildable
├─ salesCount                                    derived, rebuildable
├─ tags[], seo { title, description }
└─ version              Incremented on every save
```

How the brief's product types map onto it:

| Brief requirement | Representation |
|---|---|
| Cake size, tier count | Variants (each a priced size, with servings and tiers as attributes) |
| Flavour, filling, frosting, decoration | `single` or `multi` option groups with price adjustments |
| Colour | `colour` option group with swatches |
| Custom message | `text` option group with a maximum length |
| Custom design, reference images | `text` and `image` option groups (uploads, see [§13](#13-media-and-uploads)) |
| Event date, special instructions | Captured per cart line and at checkout |
| Preparation time | `availability.leadTimeHours` |
| Small chops packages, piece counts, trays, guest count | Variants with `pieces`, `trayCount`, `guests` attributes |
| Drink bottle size, bulk packs | Variants with `volumeMl`, `packSize` |
| Drink flavours, packaging | Option groups |

Admins build option groups in the product editor or attach a reusable template. A product stores its own copy of the groups, so editing a template never silently changes a live product.

### 7.4 PostgreSQL schema

Primary keys are time-ordered UUIDs (version 7). Amounts are integers in kobo. Timestamps are stored in UTC.

**Accounts** (created and managed by Better Auth): `user` (with `role`, `banned`, `phone`), `session`, `account`, `verification`.

**Commerce**

| Table | Key columns | Constraints and indexes |
|---|---|---|
| `orders` | `order_number`, `user_id` (nullable), `source` (storefront, quotation, admin), `status`, `payment_status`, `fulfilment_method`, customer snapshot (`customer_name`, `customer_email`, `customer_phone`), `currency`, `subtotal`, `discount_total`, `delivery_fee`, `tax_total`, `total`, `amount_paid`, `amount_refunded`, `deposit_required`, `coupon_code`, `scheduled_date`, `slot_start`, `slot_end`, `notes`, `pricing_snapshot` (JSON: tax mode and rate, rule versions), `idempotency_key`, `tracking_token_hash`, `expires_at`, `placed_at`, `confirmed_at`, `cancelled_at`, `cancel_reason`, `version` | unique `order_number`; unique `idempotency_key`; FK `user_id → user` (set null on account deletion); indexes on `(status, scheduled_date)`, `(user_id, placed_at)`, `customer_email`, `customer_phone`; checks: totals ≥ 0 and `total = subtotal − discount_total + delivery_fee + tax_total` |
| `order_items` | `order_id`, `position`, `product_ref` (MongoDB id, plain text), `product_slug`, `name`, `product_type`, `category_name`, `image_public_id`, `variant_ref`, `variant_label`, `sku`, `unit_base_price`, `unit_options_total`, `unit_price`, `quantity`, `line_total`, `discount_allocated`, `lead_time_hours`, `snapshot` (JSON: description, allergens, attributes as sold) | FK `order_id` (cascade); check `line_total = unit_price × quantity` |
| `order_item_customisations` | `order_item_id`, `position`, `group_key`, `group_label`, `kind`, `choice_label` or `text_value`, `price_delta`, `assets` (JSON list of image references) | FK `order_item_id` (cascade) |
| `order_status_history` | `order_id`, `from_status`, `to_status`, `actor_type` (system, customer, staff, provider), `actor_id`, `note`, `created_at` | FK; index `(order_id, created_at)` |
| `deliveries` | `order_id`, `method`, `status`, `zone_ref`, `zone_name`, `fee`, address snapshot (`recipient`, `phone`, `line1`, `line2`, `city`, `state`, `landmark`, `instructions`), `pickup_location` snapshot, `scheduled_date`, `slot_start`, `slot_end`, `rider_name`, `rider_phone`, `dispatched_at`, `completed_at`, `note` | unique `order_id` |
| `payments` | `order_id`, `provider` (paystack, manual), `purpose` (full, deposit, balance), `reference`, `provider_transaction_id`, `status`, `amount`, `currency`, `amount_received`, `fees`, `channel`, `card_brand`, `card_last4`, `bank`, `paid_at`, `failure_reason`, `attempt`, `recorded_by` (for manual payments) | unique `reference`; unique `(provider, provider_transaction_id)`; index `(order_id)`, `(status, created_at)` |
| `payment_events` | `provider`, `source` (webhook, verify, reconcile), `event_type`, `dedupe_key`, `reference`, `payment_id`, `signature_valid`, `payload` (JSON, redacted), `received_at`, `processed_at`, `error` | unique `(provider, dedupe_key)` |
| `refunds` | `payment_id`, `order_id`, `amount`, `reason`, `status` (requested, pending, processed, failed), `provider_refund_id`, `idempotency_key`, `initiated_by`, `processed_at` | unique `idempotency_key`; check: refunds on a payment never exceed its received amount |
| `quotations` | `quote_number`, `inquiry_ref` (MongoDB id), `user_id`, customer snapshot, `status`, `version`, `subtotal`, `discount`, `delivery_fee`, `tax`, `total`, `deposit_amount`, `valid_until`, `event_date`, `customer_note`, `internal_note`, `accept_token_hash`, `order_id`, `created_by`, `sent_at`, `accepted_at` | unique `quote_number`; unique `order_id` |
| `quotation_items` | `quotation_id`, `position`, `description`, `quantity`, `unit_price`, `line_total` | FK (cascade) |
| `quotation_revisions` | `quotation_id`, `version`, `snapshot` (JSON of items and totals as sent), `note`, `created_by` | unique `(quotation_id, version)`; rows are never updated |
| `coupons` | `code`, `type` (percent, fixed, free delivery), `value`, `max_discount`, `min_subtotal`, `starts_at`, `ends_at`, `usage_limit`, `per_customer_limit`, `used_count`, `scope` (JSON: categories or products), `campaign`, `is_active` | unique `code` (case-insensitive) |
| `coupon_redemptions` | `coupon_id`, `order_id`, `user_id`, `email`, `amount`, `status` (reserved, confirmed, released) | unique `order_id` |
| `reconciliation_runs`, `reconciliation_items` | Run: `provider`, period, summary. Item: `reference`, `issue` (missing locally, missing at provider, amount mismatch, status mismatch), details, `resolved_at`, `resolved_by` | FK run → items |

**Infrastructure**

| Table | Purpose |
|---|---|
| `outbox_events` | Durable queue of side effects: `type`, `aggregate_id`, `payload`, `dedupe_key` (unique), `status`, `attempts`, `next_attempt_at`, `last_error` |
| `audit_log` | Every staff action that changes data: `actor_id`, `action`, `entity_type`, `entity_id`, `changes`, `ip`, `created_at` |
| `rate_limit_buckets` | Fixed-window counters keyed by action and caller |

**Enumerations**

- Order status: `PENDING_PAYMENT`, `CONFIRMED`, `IN_PRODUCTION`, `READY_FOR_PICKUP`, `OUT_FOR_DELIVERY`, `COMPLETED`, `CANCELLED`, `EXPIRED`
- Order payment status: `UNPAID`, `PARTIALLY_PAID`, `PAID`, `PARTIALLY_REFUNDED`, `REFUNDED`
- Payment status: `INITIATED`, `PENDING`, `SUCCEEDED`, `FAILED`, `ABANDONED`, `EXPIRED`, `NEEDS_REVIEW`
- Quotation status: `DRAFT`, `SENT`, `ACCEPTED`, `DECLINED`, `EXPIRED`, `WITHDRAWN`, `CONVERTED`

---

## 8. Cross-database consistency

MongoDB and PostgreSQL cannot share a transaction. The design makes that safe with four rules.

### 8.1 Rule 1 — copy, never join

When an order is created, everything it needs is copied into PostgreSQL: product name, slug, image reference, variant label, every selected option with its label and price, lead time, the delivery zone's name and fee, the customer's contact details, the address, and the tax rule in force. After that moment the order never reads the product catalogue.

A product can be renamed, repriced, archived, or deleted and every past order still displays and totals correctly. The stored `product_ref` is used for one thing only: offering a "view product" link when the product still exists.

### 8.2 Rule 2 — references across databases are plain strings

No foreign key spans the two databases, so code never assumes a referenced document exists. Every such lookup has a defined behaviour when the target is missing.

### 8.3 The outbox

Rule 3 — a change that must happen in both databases, or in an outside service, is written first as a row in `outbox_events` **inside the same PostgreSQL transaction** as the change that caused it. If the transaction commits, the event exists; if it rolls back, the event never did.

Events are then delivered three ways, so no single mechanism is a point of failure:

1. **Immediately.** After the response is sent, the server processes that order's events (Next.js `after()`).
2. **By schedule.** A cron job sweeps for unprocessed events, claiming rows with `FOR UPDATE SKIP LOCKED` so two runs never process the same event.
3. **On demand.** Loading the admin dashboard triggers a sweep. This keeps things moving even where scheduled jobs are infrequent.

Failures retry with increasing delays. After the final attempt the event is marked failed and surfaces as an alert on the admin overview.

Event types: `order.placed`, `order.confirmed`, `order.status_changed`, `order.cancelled`, `order.expired`, `payment.needs_review`, `refund.requested`, `refund.settled`, `quotation.sent`, `quotation.accepted`, `stock.commit`, `stock.release`, `cart.clear`, `stats.sale_recorded`, `review.requested`.

### 8.4 Rule 4 — every handler is safe to run twice

- MongoDB updates are guarded by current state (for example, a stock hold is committed only `where status = "held"`), so a repeat changes nothing.
- Each email is tied to its outbox event; a processed event is never sent again.
- Calls to Paystack carry our own unique reference or idempotency key.

### 8.5 Writes that span both databases

The order of operations is always **hold in MongoDB → commit in PostgreSQL → finish through the outbox**:

| Step | If it fails |
|---|---|
| 1. Hold stock in MongoDB (a `stockHolds` document with an expiry, created in one MongoDB transaction together with the stock decrement) | Nothing else has happened. The customer sees which item is short. |
| 2. Commit the order in PostgreSQL | The hold is released immediately. If that release also fails, the hold expires by itself. |
| 3. Outbox: commit or release the hold, clear the cart, send email | Retried until done. The order is already safely recorded. |

Holds expire automatically, so abandoned checkouts can never lock stock permanently.

### 8.6 Derived numbers

A product's rating average, review count, and sales count are stored on the product for fast sorting. They are derived: a script rebuilds them from reviews and order items at any time. Slight delay is acceptable; drift is repairable.

### 8.7 Account deletion

Orders, payments, and refunds are retained as financial records with the account link set to null and the snapshot kept. The MongoDB profile, addresses, wishlist, cart, and notifications are deleted. Reviews are kept but anonymised.

---

## 9. Core engines

### 9.1 Money

- Every amount is an integer number of **kobo** (₦1 = 100 kobo). No floating-point arithmetic touches money.
- Currency is NGN and is stored on every order, payment, and quotation so that adding another currency later does not require guessing.
- One formatting function produces every displayed price.
- Percentages round half-up to the nearest kobo. A discount is split across order lines by the largest-remainder method so the parts always add up to the whole; partial refunds rely on this.

### 9.2 Pricing engine

One set of pure functions in `modules/pricing`, with no database or network access, so every rule is unit-testable.

```
priceLine(product, variantId, selections, quantity)
  → { unitBase, unitOptionsTotal, unitPrice, lineTotal, breakdown[] }

priceCart(lines, coupon, deliveryQuote, taxSettings)
  → { subtotal, discountTotal, deliveryFee, taxTotal, total, lines[], notices[] }
```

Order of calculation:

1. Line unit price = variant price + flat option adjustments + percentage option adjustments.
2. Line total = unit price × quantity, plus any per-order (non-multiplied) adjustments.
3. Subtotal = sum of line totals.
4. Discount applies to the subtotal only (delivery is discounted only by a free-delivery coupon).
5. Delivery fee comes from the zone, after any free-delivery threshold.
6. Tax, when enabled: either already included in prices (shown as an informational line) or added on top.
7. Total = subtotal − discount + delivery + added tax.

The engine validates as it prices: unknown or inactive variant, missing required group, too many or too few choices, a choice that does not apply to the chosen variant, text over the length limit, and quantity outside the product's minimum, maximum, or step all produce typed errors.

**Where it runs.** The server runs it when the cart is read, when anything is added or changed, and again at checkout; those results are the only ones used. The product page also runs the same functions in the browser to update the displayed price instantly as options are picked. That figure is a preview: the server reprices on "add to cart" and the server's number is what is stored and charged.

### 9.3 Cart

- A cart document stores **selections only**: product id, variant id, chosen options, quantity, note. It stores no prices used for charging. It also records the unit price the customer last saw, purely to show "the price of this item has changed" when it has.
- **Guest carts** are identified by a random 256-bit token in an HTTP-only, same-site cookie. Only the token's hash is stored. Guest carts expire 30 days after last use.
- **Signed-in carts** are identified by account id and last 90 days.
- **Merging on sign-in:** lines with the same product, variant, and options have their quantities added (capped at the product maximum); other lines are appended. The guest cart is then deleted and its cookie cleared.
- **Every read re-validates** each line against the current catalogue. A line whose product was unpublished, whose variant or option was removed, or whose quantity is no longer allowed stays visible but is flagged with the reason and excluded from the total until fixed or removed.
- Updates use React's optimistic state for instant feedback, then reconcile with the server's response.

### 9.4 Availability and scheduling

One function answers "when can this cart be fulfilled?" It is used by the product page, the cart, the checkout date picker, and again inside order creation.

Inputs: cart lines, fulfilment method, delivery zone, and the current time in the business's time zone (**Africa/Lagos**, UTC+1, no daylight saving).

It works out:

- **Earliest date** — now plus the longest lead time among the cart's items, pushed past the daily order cut-off, closed days, and holidays.
- **Same-day eligibility** — only if every item allows it, the zone allows it, and the cut-off has not passed.
- **Slots for a date** — the configured windows for that weekday and method, minus those already at capacity.
- **Restrictions** — items that cannot be delivered, items excluded from the chosen zone, and the zone's minimum order value.

**Slot capacity is counted in PostgreSQL**, from confirmed and pending orders for that date and slot, inside the order-creation transaction and under an advisory lock for that slot. Two customers cannot both take the last place. Capacity *settings* come from MongoDB; the *count* comes from where orders live.

Dates are stored as calendar dates plus slot start and end times, alongside a UTC instant for sorting. An order "for Saturday" means Saturday in Lagos regardless of where the server runs.

### 9.5 Stock

| Availability mode | Behaviour |
|---|---|
| `made_to_order` | No stock count. Limited by lead time and slot capacity. Most cakes and small chops. |
| `stocked` | Each variant has a count. Checked and held at checkout, as in [§8.5](#85-writes-that-span-both-databases). Typical for bottled drinks. |
| `unavailable` | Visible but not purchasable. |

A stock decrement is a single conditional update (`where stock ≥ quantity`), so overselling is impossible even under simultaneous checkouts. Low-stock alerts on the admin overview read the same counts.

Ingredient and supply inventory (the admin dashboard's Inventory module) is tracked separately in `inventoryItems` and `inventoryMovements` and adjusted by staff. Version 1 does not deduct ingredients automatically per order; that needs recipes per product, which is listed as future work in [§23](#23-out-of-scope-for-version-1).

---

## 10. Checkout, orders, and payments

### 10.1 The flow

```mermaid
sequenceDiagram
    autonumber
    participant C as Customer browser
    participant N as Next.js server
    participant M as MongoDB
    participant P as PostgreSQL
    participant S as Paystack
    C->>N: Place order (checkout key, contact, fulfilment, schedule)
    N->>M: Load cart, products, zone, settings
    N->>N: Validate everything and price on the server
    N->>M: Hold stock (expires automatically)
    N->>P: One transaction - order, items, snapshots, delivery, coupon use, payment record, outbox
    N->>S: Initialise transaction (amount, our reference)
    S-->>N: Payment page address
    N-->>C: Redirect to Paystack
    C->>S: Customer pays
    S-->>C: Redirect to order confirmation
    par Webhook
        S->>N: charge.success (signed)
    and Return
        C->>N: Load order confirmation
    end
    N->>S: Verify transaction by reference
    N->>P: One transaction - record event once, mark payment, confirm order, history, outbox
    N->>M: Outbox - commit stock, clear cart
    N-->>C: Order confirmed
```

Mapped to the brief's fifteen steps: steps 1–8 happen before the PostgreSQL transaction; steps 9–11 are that transaction; step 12 is the Paystack call; steps 13–14 are verification and the second transaction; step 15 is the outbox.

### 10.2 Order creation in detail

1. **Checkout key.** The checkout page generates a unique key when it loads and sends it with the order. It is stored as `orders.idempotency_key` (unique). A double-click, a retry on a bad connection, or a browser "resubmit" returns the existing order instead of creating a second one.
2. **Validate** the contact details, address, date, and slot with Zod, then re-run cart validation and scheduling against live data.
3. **Price** with the engine. Any amount in the request is ignored.
4. **Hold stock** for stocked items.
5. **PostgreSQL transaction:**
   - take the slot's advisory lock and re-check capacity;
   - lock the coupon row, re-check validity and limits, insert the redemption as reserved;
   - insert the order (`PENDING_PAYMENT`, with an expiry), its items, customisation snapshots, and delivery record;
   - insert the first status-history row;
   - insert the payment (`INITIATED`) with a newly generated reference;
   - insert the `order.placed` outbox event.
6. **Initialise** the Paystack transaction with the server's amount and our reference, then mark the payment `PENDING` and redirect.

If Paystack cannot be reached at step 6, the order exists and is unpaid. The customer is taken to `/pay/[orderId]` to retry; nothing is lost and nothing is duplicated.

**Zero-total orders** (a coupon covering everything) skip Paystack and are confirmed directly, with a payment record marked as not required. A total above zero but below Paystack's minimum charge is rejected at the coupon step with a clear message.

### 10.3 Order states

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED: payment or deposit verified
    PENDING_PAYMENT --> EXPIRED: payment window elapsed
    PENDING_PAYMENT --> CANCELLED: cancelled before payment
    EXPIRED --> CONFIRMED: late payment and still fulfillable
    CONFIRMED --> IN_PRODUCTION
    IN_PRODUCTION --> READY_FOR_PICKUP
    IN_PRODUCTION --> OUT_FOR_DELIVERY
    READY_FOR_PICKUP --> COMPLETED
    OUT_FOR_DELIVERY --> COMPLETED
    CONFIRMED --> CANCELLED: cancelled by staff
    IN_PRODUCTION --> CANCELLED: cancelled by staff
    COMPLETED --> [*]
    CANCELLED --> [*]
```

- Transitions are defined in one table in `modules/orders`. Anything not in the table is rejected, whoever asks.
- Every transition writes a history row (who, when, from, to, note) and an outbox event in the same transaction.
- Payment status is tracked separately from order status, because a completed order can later be refunded and a deposit order is confirmed while only part-paid.
- A deposit order cannot move to ready or out-for-delivery while a balance is outstanding, unless a manager overrides with a recorded reason.
- Orders carry a `version` number. Two staff members editing the same order cannot silently overwrite each other; the second save is told the order changed.
- After payment, an order's priced items are not editable. Changes go through cancellation and refund. Fulfilment details (address, date, slot, rider) remain editable by staff, with history.

### 10.4 Payment abstraction

```
interface PaymentProvider {
  initialise(input)       → { reference, redirectUrl }
  verify(reference)       → { status, amountReceived, currency, channel, fees, paidAt, card?, bank? }
  parseWebhook(rawBody, headers) → VerifiedEvent | Rejected
  refund(input)           → { providerRefundId, status }
  listTransactions(range) → page of provider transactions        (for reconciliation)
}
```

`PaystackProvider` is the only online implementation. A `manual` provider records payments staff receive directly (cash or bank transfer for balances and phone orders); these are created only by managers, require a note, are audit-logged, and are labelled as manual everywhere. A fake provider exists for automated tests only, and environment validation refuses to start a production build with it enabled.

All status changes go through **one function**, `applyPaymentResult(reference, verifiedResult, source)`. The webhook, the return page, the retry page, and the reconciliation job all call it. There is one code path to get right.

### 10.5 Webhooks

1. Read the **raw** request body before any parsing.
2. Compute HMAC-SHA512 of the raw body with the Paystack secret key and compare it to the `x-paystack-signature` header using a constant-time comparison. On mismatch: record the attempt, respond 401, stop.
3. Derive a dedupe key from the event type and Paystack's own identifier for the object, and insert a `payment_events` row. The unique constraint makes a repeated delivery a no-op; respond 200.
4. For charge events, **call Paystack's verify endpoint anyway**. The webhook is treated as a prompt to check, not as proof.
5. Call `applyPaymentResult`. Respond 200 only after the transaction commits, so that a failure on our side causes Paystack to redeliver.

Stored payloads are redacted: card authorisation codes and anything not needed for support or reconciliation are dropped. Card numbers never reach us.

### 10.6 Applying a payment result

Inside one PostgreSQL transaction:

1. Lock the payment row.
2. If it is already in a final state, stop. This is what makes repeats harmless.
3. Check the verified currency and amount against the payment's expected amount.
4. Update the payment, the order's `amount_paid` and payment status, and the order status (to `CONFIRMED` on the first sufficient payment), add a history row, confirm the coupon redemption, and add outbox events.

| Situation | Handling |
|---|---|
| Amount and currency match | Payment succeeds; order confirmed (or balance cleared). |
| Amount is less than expected | Payment marked `NEEDS_REVIEW`; order stays unconfirmed; staff alerted to collect the difference or refund. |
| Amount is more than expected | Order confirmed; payment flagged for a refund of the excess. |
| Wrong currency | `NEEDS_REVIEW`. |
| Order already paid by another attempt | Second payment flagged for refund. |
| Order expired, still fulfillable (date and stock still available) | Order revived and confirmed. |
| Order expired or cancelled, not fulfillable | Payment flagged for refund; customer and staff notified. |
| Paystack reports failure or abandonment | Payment marked accordingly; the customer can retry, which creates a new attempt with a new reference. |

### 10.7 Never trusting the browser

The return from Paystack carries only a reference in the URL. The confirmation page looks up that reference, confirms it belongs to an order the visitor may see (by session, or by the private tracking token set at checkout), and asks Paystack directly. The page never accepts a "success" parameter.

### 10.8 Pending and expired payments

- An unpaid order expires after a configurable window (default 60 minutes). Expiry releases its stock hold and coupon reservation.
- Any pending payment older than two minutes is re-verified whenever its order is viewed by the customer or staff, as well as by the scheduled job. Bank transfers that settle late are therefore picked up.
- Before expiry, the customer receives one reminder email with a link to complete payment.

### 10.9 Refunds

- Managers and admins only, after re-entering their password.
- Full or partial. The database refuses a refund that would exceed what the payment received.
- Each request carries an idempotency key, is recorded as `REQUESTED`, sent to Paystack, and settled when Paystack's refund webhook arrives or the scheduled check confirms it.
- A failed refund is surfaced to staff with the provider's reason.
- Manual payments are refunded manually and recorded with a note.
- Refunds update the order's `amount_refunded` and payment status and restore stock only if staff choose to.

### 10.10 Reconciliation

A daily job fetches the provider's transactions for the previous day and compares them with our payments by reference, amount, and status. Every difference becomes a reconciliation item for staff to resolve. The admin payments screen shows the latest run, open items, and totals for money received, fees, refunds, and net.

---

## 11. Custom Order Studio

Custom cakes are priced by conversation, not by a price list. They get their own model and are never forced into the fixed-price product shape.

### 11.1 Pipeline

```
Inquiry (MongoDB)  →  Quotation (PostgreSQL)  →  Order (PostgreSQL)  →  Production
 customer's brief      priced, versioned offer    deposit, then balance    tracked like any order
```

1. **Inquiry.** A multi-step form at `/custom-order`: event type, cake type, size or servings and tiers, flavours, design description, colours, wording, inspiration images (up to five), event date and time, budget range, delivery or pickup, special instructions, contact details. Guests can submit. Stored in `inquiries` with a reference such as `JCQ-261201-4827`. The customer and staff are both emailed.
2. **Review.** Staff see the inquiry in `/admin/custom-orders`, assign it, change its status, and exchange messages with the customer. Messages are stored on the inquiry and emailed; the customer replies from their account or from a private link. Phone and WhatsApp contact details are one tap away.
3. **Quotation.** Staff build a quotation: free-text line items with quantities and prices, delivery fee, discount, deposit amount, validity date, and a note. Sending it stores an immutable revision and emails a private link to `/quote/[token]`.
4. **Revision.** Editing a sent quotation creates a new version. The previous link shows "this quotation was updated" and points to the current version. A customer can only ever accept the latest one.
5. **Acceptance.** The customer accepts or declines. Accepting converts the quotation into an order in one PostgreSQL transaction (items copied from the quotation, `source = quotation`, deposit recorded) and takes the customer to pay the deposit.
6. **Deposit and balance.** The deposit is a normal Paystack payment with `purpose = deposit`. Once verified, the order is confirmed and enters production. The balance is a second payment with `purpose = balance`, requested by email and payable at `/pay/[orderId]`.
7. **Production and completion.** From here the order uses the same states, history, delivery record, and notifications as any other order.

### 11.2 Inquiry statuses

`new` → `in_review` → `awaiting_customer` ⇄ `in_review` → `quoted` → `accepted` → `converted`, with `declined` and `closed` reachable from any open state.

### 11.3 Guards

- The event date must respect the minimum notice for custom work (configurable; default 5 days).
- Quotations expire on their validity date and can be reissued.
- Accepting uses the quotation's version number, so two clicks or two tabs cannot create two orders.
- Inspiration images are private. Only the customer and staff can view them. See [§13.3](#133-customer-uploads).

---

## 12. Authentication and access control

### 12.1 Where identity lives

**Decision A1: Better Auth stores accounts and sessions in PostgreSQL through its Prisma adapter.**

- Every order, payment, quotation, refund, and audit entry can then reference the account with a real foreign key. The brief requires referential integrity for financial data; this extends it to "who".
- Roles sit beside the audit log that records changes to them, in one transaction.
- Signing in does not depend on the MongoDB free tier's shared capacity.

The customer *profile* — phone, addresses, preferences, wishlist — stays in MongoDB exactly as the brief specifies, keyed by the account id. It is created the first time it is needed, so a failure there can never block sign-up.

The alternative, Better Auth's MongoDB adapter, would keep all customer data in one place but leaves orders pointing at an account by an unenforced string.

### 12.2 Features

| Brief requirement | Implementation |
|---|---|
| Registration, login, logout | Email and password. |
| Password reset | Emailed single-use link with a short expiry. |
| Email verification | Sent on registration. Unverified customers can shop; verification is required before a guest order is attached to an account. |
| Profile, addresses, order history, wishlist, notifications | Customer dashboard, [§6.4](#64-customer-account--account-layout-signed-in-customers-only). |
| Session security | HTTP-only, secure, same-site cookies. Sessions are stored server-side and can be revoked. |
| Brute-force protection | Rate limits on login, registration, reset, and verification. Responses do not reveal whether an email is registered. |
| Staff accounts | Created by an admin or by the `create-admin` script. There is no public route to a staff role. Two-factor authentication (authenticator app) is required for staff roles. |

### 12.3 Guest orders and accounts

A guest order is linked to an account only when an account with the same email exists **and that email is verified**. Without that rule, anyone could register with someone else's email and read their orders.

### 12.4 Roles and permissions

| Role | Who |
|---|---|
| `customer` | Every registered shopper |
| `staff` | Kitchen and dispatch |
| `manager` | Runs the shop day to day |
| `admin` | Owner |

| Capability | customer | staff | manager | admin |
|---|:-:|:-:|:-:|:-:|
| Own profile, addresses, orders, wishlist, reviews | ✓ | ✓ | ✓ | ✓ |
| View all orders and custom requests | | ✓ | ✓ | ✓ |
| Update production and fulfilment status | | ✓ | ✓ | ✓ |
| Cancel orders, edit fulfilment details | | | ✓ | ✓ |
| Products, categories, inventory | | view | ✓ | ✓ |
| Quotations: create, send, revise | | | ✓ | ✓ |
| Customers: view, add notes | | | ✓ | ✓ |
| Promotions, reviews moderation, content | | | ✓ | ✓ |
| View payments | | | ✓ | ✓ |
| Record manual payments | | | ✓ | ✓ |
| Issue refunds, resolve reconciliation items | | | ✓ | ✓ |
| Revenue analytics | | | ✓ | ✓ |
| Settings (business, delivery, payments, tax) | | | | ✓ |
| Team: invite staff, change roles | | | | ✓ |

Permissions are defined once as `resource:action` pairs in `server/auth/permissions.ts` and checked by name (`can(user, "refund:create")`), never by comparing role strings in feature code.

### 12.5 Where checks happen

1. **Request interception** (Next.js `proxy.ts`): a cheap first pass that redirects visitors with no session cookie away from `/account` and `/admin`. It is a convenience, not a security boundary.
2. **Layouts** for `(account)` and `(admin)` load the session and role and refuse to render otherwise.
3. **Every Server Action and Route Handler** checks permission through the action wrapper. This is the real boundary: an action is a public endpoint whether or not a page links to it.
4. **Every query for customer data is scoped by the account id from the session**, never by an id from the request alone.

---

## 13. Media and uploads

### 13.1 Delivery

Images are served straight from Cloudinary through a custom `next/image` loader that requests the right width, automatic format (AVIF or WebP), and automatic quality. This keeps image traffic off Vercel's optimiser and its quota.

Each stored image records `publicId`, dimensions, alt text, and a dominant colour used as the placeholder while it loads, so layouts never jump.

### 13.2 Staff uploads

The browser uploads directly to Cloudinary using a short-lived signature from our server. The signature fixes the destination folder, allowed formats, and maximum size, so the browser cannot change them. Files never pass through our server, which also avoids Vercel's request-size limit. After upload, the server confirms the asset with Cloudinary before saving its reference.

### 13.3 Customer uploads

Inspiration and reference images follow the same signed flow with stricter terms:

| Control | Value |
|---|---|
| Formats | JPEG, PNG, WebP, HEIC. No SVG, no documents. |
| Size | 8 MB per file |
| Count | 5 per inquiry or cart line |
| Rate | Limited per session and per IP address |
| Privacy | Uploaded as Cloudinary **authenticated** assets. They have no public address; staff and the owner view them through short-lived signed links. |
| Verification | The server checks Cloudinary's response signature and re-reads the asset's type and size before accepting the reference. A reference outside the expected folder is rejected. |
| Clean-up | Uploads start in a temporary folder and are moved when the form is submitted. A daily job deletes anything left there for more than 24 hours. |

---

## 14. Notifications and email

All email goes through one `Mailer` interface (Resend in production, a console logger in development) and is sent from outbox handlers, so a failed send is retried and never blocks a purchase.

| Trigger | Customer | Staff |
|---|---|---|
| Registration | Verify email, welcome | |
| Password reset requested | Reset link | |
| Order placed, awaiting payment | Reminder with payment link (sent once, before expiry) | |
| Payment verified | Confirmation and receipt | New order alert |
| Status changes (in production, ready, out for delivery, completed) | Update with tracking link | |
| Order cancelled, refund requested, refund settled | Notice | |
| Payment needs review | | Alert |
| Custom inquiry submitted | Acknowledgement | New inquiry alert |
| Staff message on an inquiry | Message with reply link | |
| Quotation sent or revised | Quotation link | |
| Quotation accepted, deposit received | Confirmation | Alert |
| Balance due | Payment link | |
| Order completed, some days later | Review request | |
| Stock below threshold | | Daily digest |

Signed-in customers also receive these as in-app notifications. Marketing email is separate, opt-in, and always carries an unsubscribe link.

The notification layer is channel-agnostic, so SMS or WhatsApp can be added later as another channel without touching the code that raises events.

---

## 15. Rendering, caching, and performance

### 15.1 Rendering by area

| Area | Strategy |
|---|---|
| Homepage, collection pages, content pages | Rendered on the server and cached. Rebuilt when the relevant content changes. |
| Shop listing | Cached shell and category data. Results stream in for the current search, filters, and sort. |
| Product page | Cached. Live availability and the configurator's interactivity load as separate small islands. |
| Cart, checkout, account, admin | Rendered per request. Never cached. |

### 15.2 Cache invalidation

Catalogue and content reads are tagged: `products`, `product:<slug>`, `categories`, `content:<key>`, `settings`, `delivery`. Each admin write invalidates exactly the tags it affects, so a price change appears on the storefront straight away while everything else stays cached.

This design means most page views never touch MongoDB, which matters on the free tier.

### 15.3 Filtering without page reloads

Search, category, sort, price range, bestseller, new, and availability filters live in the URL (`/shop/cakes?sort=price-asc&max=30000`). Changing one updates the URL in place and streams the new results while the previous ones stay visible, dimmed. Filtered views are shareable and survive a refresh, and work as plain links if JavaScript has not loaded yet.

Listings are paginated on the server. A "Load more" control fetches the next page; each page also has a real address for search engines and for slow connections.

### 15.4 Budget for poor mobile networks

| Measure | Target |
|---|---|
| Largest Contentful Paint (home, product) on a throttled 4G profile | Under 2.5 seconds |
| Cumulative Layout Shift | Under 0.1 |
| JavaScript for first load on public pages | Under 130 KB compressed |
| Web fonts | Two variable font files, Latin subset, self-hosted, with fallback metrics matched to prevent shift |

How:

- Server Components by default. A component becomes a client component only when it needs interaction: cart drawer, product configurator, carousel dots, filter controls, forms.
- Animation uses Motion's lazy-loaded feature set and appears in a handful of places: section reveal, drawer and menu transitions, the signature-cakes stack. All of it is disabled for visitors who prefer reduced motion.
- Every image declares accurate `sizes` so phones never download desktop images. Only the hero image is prioritised; everything else is lazy.
- Charts, the rich admin editors, and the admin shell are never included in public bundles.
- Database queries select only the fields a view needs. Lists never load full product documents.

---

## 16. UI design system

One system serves the storefront, the account area, and the admin dashboard. The dashboard uses the same tokens at a denser scale.

### 16.1 Colour

Brief palette:

| Token | Value | Use |
|---|---|---|
| `ivory` | `#FAF7F2` | Page background |
| `white` | `#FFFFFF` | Cards, inputs, sheets |
| `blush` | `#EAD8D0` | Soft surfaces: price pill, badges, selected states |
| `champagne` | `#D6BD92` | Accent: hairlines, frames, highlights, focus on dark |
| `cocoa` | `#755344` | Secondary text and icons |
| `espresso` | `#38251F` | Primary text |
| `deep-brown` | `#211714` | Primary button, footer, dark sections |

Derived tokens, added because the brief palette alone cannot meet accessibility contrast in two cases:

| Token | Value | Why |
|---|---|---|
| `champagne-ink` | `#8A6A35` | Champagne on Ivory has a contrast ratio of about 1.7:1, far too low for text. This darker gold reaches about 4.7:1 and is used wherever an accent colour carries small text on a light surface. |
| `muted` | `#84695C` | Tertiary text (card descriptions, helper text). About 5.0:1 on White and 4.7:1 on Ivory. |
| `line` | Espresso at 12% opacity | Borders and dividers |
| `success` `warning` `danger` `info` | `#2F6B4F` `#9A6412` `#A6302A` `#3B5B7A` | Status only, warm-tuned to sit with the palette |

Checked pairings: Espresso on Ivory about 13:1; Cocoa on Ivory about 6.4:1; Cocoa on Blush about 4.9:1; Champagne on Deep Brown about 9.6:1. Phase 2 adds an automated test that fails the build if any token pairing in use drops below WCAG AA.

Rule: Champagne is decorative on light surfaces and textual only on Deep Brown.

### 16.2 Typography

| Role | Typeface | Size (smallest → largest screen) | Line height | Notes |
|---|---|---|---|---|
| Display (hero) | Fraunces, weight 500 | 2rem → 4.5rem | 1.05 | Tracking −0.02em |
| H1 | Fraunces 500 | 1.75rem → 3.5rem | 1.1 | |
| H2 | Fraunces 500 | 1.5rem → 2.75rem | 1.15 | |
| H3 | Fraunces 500 | 1.25rem → 1.75rem | 1.2 | |
| Card title | Instrument Sans 600 | 1.0625rem → 1.25rem | 1.25 | |
| Body large | Instrument Sans 400 | 1.0625rem → 1.125rem | 1.6 | |
| Body | Instrument Sans 400 | 1rem | 1.6 | |
| Small | Instrument Sans 400 | 0.875rem | 1.5 | |
| Eyebrow | Instrument Sans 500 | 0.75rem | 1.3 | Uppercase, tracking 0.14em |
| Price | Instrument Sans 600 | Inherits | — | Tabular figures |

- Sizes scale fluidly with `clamp()` between the smallest and largest values. No heading drops below a size that fits its longest word in 226px, the content width at a 250px screen.
- Headings use sentence case and balanced line wrapping.
- Fraunces is a soft, high-contrast serif with an optical-size axis: delicate at display sizes, sturdy at small ones. It reads as crafted and warm without the generic "luxury template" look of the usual choices.
- **Check before committing (A9):** both typefaces must include ₦. If Instrument Sans does not, body text uses Inter, which does.

### 16.3 Shape, depth, spacing

| Token | Value | Use |
|---|---|---|
| `radius-card` | 28px | Product card, large panels |
| `radius-media` | 20px | Images inside cards (card radius minus card padding, so curves stay concentric) |
| `radius-panel` | 16px | Dashboard cards, dialogs |
| `radius-control` | 12px | Inputs, selects, category rail items |
| `radius-pill` | 999px | Buttons, badges, price pill, navigation |
| `shadow-card` | Two soft layers tinted Deep Brown, ~12% at most | Product cards, floating navigation |
| `shadow-overlay` | One deeper layer | Drawers, dialogs, menus |
| Spacing | 4px base scale | Everything |
| Section rhythm | 56px → 128px, fluid | Space between page sections |
| Container | 1320px maximum, gutters 12px → 40px, fluid | Page width |

Two shadow levels only. No gradients except the legibility scrim on photographs that carry text. No glass effects except the product badge's light blur, which comes from the card reference.

### 16.4 Buttons

| Variant | Appearance | Use |
|---|---|---|
| Primary | Deep Brown pill, Ivory label | Main action on a view |
| Primary with arrow | Primary plus an Ivory circle holding a north-east arrow | Purchase actions and key links (from the card reference) |
| Secondary | 1px Espresso outline pill | Alternative action |
| Soft | Blush pill, Espresso label | Low-emphasis actions, filters |
| Ghost | Text only, underline on hover | Tertiary actions |
| Destructive | Danger outline, filled on confirm | Delete, cancel, refund |
| Icon | 44px circle | Cart, menu, carousel controls |

Sizes: small 36px (dashboard only), default 44px, large 52px. Every button has visible hover, focus, pressed, disabled, and loading states. A loading button keeps its width.

### 16.5 Motion

| Use | Behaviour |
|---|---|
| Section reveal | Fade and 12px rise, once, 400ms |
| Card hover (pointer devices) | Image scales to 1.03; arrow nudges 2px |
| Drawer, dialog, mobile menu | Slide or fade, 250ms |
| Signature-cakes stack | Sticky stacking on scroll |
| Cart count | Brief scale pulse on change |

Durations stay under 500ms. Nothing loops. Everything is removed when the visitor prefers reduced motion.

### 16.6 Shared components

Built once in Phase 2 and Phase 4, then reused by every later phase.

| Component | Used in |
|---|---|
| `ProductCard` | Home, shop, collections, related products, wishlist, search |
| `SectionHeading` | Every public section |
| `FramedMedia` | Hero, story, gallery, collection headers |
| `ArrowButton`, `PricePill`, `Badge`, `StatusBadge` | Storefront and dashboards |
| `CategoryRail` (desktop) and `CategoryPills` (mobile) | Shop pages |
| `ImageCarousel` | Product card, product gallery |
| `OptionControls`, `QuantityStepper` | Product page, cart line editor |
| `OrderSummary` | Cart, checkout, confirmation, order detail, receipt |
| `OrderTimeline` | Tracking, account order detail, admin order detail |
| `ResponsiveTable` | Every list in the account area and admin |
| `Field` wrappers for React Hook Form | Every form |
| `EmptyState`, `ErrorState`, skeletons | Every data view |
| `Money` | Every price |

### 16.7 Accessibility

Target: WCAG 2.2 level AA. Semantic HTML first. Visible focus rings on every interactive element. Touch targets of 44px. Forms with real labels, inline errors tied to their fields, and an error summary. Carousels operable by keyboard and announced correctly. Dialogs and drawers trap and restore focus (provided by Radix). Automated accessibility checks run in the end-to-end suite.

---

## 17. Responsive strategy

The smallest supported width is **250px**. Base styles are written for that width; larger layouts are added on top.

| Width | Role |
|---|---|
| 250px | Base. Content width 226px. |
| 320px, 375px, 430px | Phones |
| 768px | Tablet |
| 1024px | Laptop; sidebars appear |
| 1280–1440px | Desktop |
| 1920px | Large desktop; content stays within the container |

Components that appear in different-width slots — product card, order summary, statistic tiles — respond to their **container**, so the same card is correct in a one-column phone list, a two-column grid beside a sidebar, and a four-column desktop row.

| Element | Small screens | Large screens |
|---|---|---|
| Navigation | Logo pill, cart button, menu button; full-screen sheet for links | Three floating pills |
| Product grid | 1 column below 480px, 2 from 480px | 3 from 1024px, 4 from 1440px (2–3 beside the category rail) |
| Product card footer | Price and action stack when the card is narrower than 280px | Side by side |
| Shop categories | Sticky, horizontally scrollable pills under the navigation | Sticky left rail |
| Shop filters | Bottom sheet with an "apply" bar | Inline controls above the grid |
| Product page | Gallery, then details; add-to-cart bar fixed to the bottom | Two columns; details column sticks |
| Cart | Full-screen sheet | 420px side drawer |
| Checkout | One column; summary collapses into a tappable total bar | Form beside a sticky summary |
| Forms | One field per row; correct mobile keyboards for phone, email, numbers | Two-column where fields pair naturally |
| Account navigation | Horizontal scrollable tabs | Left sidebar |
| Admin navigation | Menu sheet plus a compact top bar | Left sidebar |
| Tables | Each row becomes a card with labelled values and its primary action | Standard table |
| Charts | Simplified axes; horizontal scroll inside the chart's own frame only | Full detail |

Guarantees enforced by automated tests at every width in the table: the page never scrolls horizontally, no text is clipped, and long values (a product name, `₦1,250,000`, an email address) wrap or truncate deliberately.

---

## 18. SEO

| Item | Implementation |
|---|---|
| Page metadata | Title and description for every route through the Next.js metadata API. Products and categories use their own SEO fields with sensible fallbacks. |
| Canonical addresses | Every page declares one. Filtered, sorted, and searched listings point to the unfiltered page and are marked not to be indexed. |
| Open Graph and social images | 1200 × 630 images produced by Cloudinary from the product or page photograph. |
| Sitemap | Generated from published products, categories, and content pages. |
| Robots | Disallows `/admin`, `/account`, `/cart`, `/checkout`, `/pay`, `/quote`, `/api`. |
| Structured data | `Product` with `Offer` on product pages; `AggregateRating` only when real approved reviews exist; `Bakery` (a local-business type) on the home and contact pages; `BreadcrumbList` on shop and product pages; `FAQPage` on `/faq`. |
| Addresses | `/product/red-velvet-celebration-cake`. If a slug changes, the old one redirects permanently. |
| Images | Descriptive alt text is required in the product editor. |
| Semantics | One `h1` per page, ordered headings, landmark elements. |

---

## 19. Security

### 19.1 Risk register

| # | Risk | Mitigation |
|---|---|---|
| 1 | Price tampering through altered requests | The server computes every price from the catalogue. Carts store selections, not prices. Amounts in requests are ignored. |
| 2 | Faked payment success | The return page and webhook both verify with Paystack by reference and compare amount and currency before anything changes. |
| 3 | Forged or replayed webhooks | HMAC-SHA512 over the raw body with constant-time comparison; unique dedupe key per event; verify call regardless. |
| 4 | Reading another customer's data by changing an id | Every query is scoped to the session's account. Guest order access requires a 256-bit private token or the order number together with its email or phone. |
| 5 | Privilege escalation | Roles are never read from a request. Role changes are admin-only, require re-authentication, and are audit-logged. No public path creates staff. |
| 6 | Malicious or abusive uploads | Server-signed parameters fix folder, type, and size; assets are verified after upload; customer files are private; SVG is refused; rate limits and counts apply. |
| 7 | Script injection through content, product text, or reviews | Text is stored as plain text or restricted Markdown and rendered without raw HTML. Structured data is serialised with HTML-significant characters escaped. A content security policy restricts script sources. |
| 8 | Cross-site request forgery | Same-site cookies; origin checks on Server Actions; Better Auth's protections; webhooks authenticate by signature, not cookie. |
| 9 | Query injection into MongoDB | Every input is parsed by Zod into plain strings, numbers, and known enumerations before it reaches a query. Request objects are never passed into filters. Search text is escaped. |
| 10 | Brute force and enumeration | Rate limits on login, registration, password reset, order tracking, coupon checks, contact and inquiry forms, and upload signing. Responses are uniform whether or not a record exists. |
| 11 | Coupon abuse and race conditions | Row lock and uniqueness in PostgreSQL; per-customer limits; redemption reserved at order creation and confirmed at payment. |
| 12 | Duplicate orders or charges | Checkout key on orders; unique payment references; single apply function that stops on final states. |
| 13 | Overselling and overbooking | Conditional stock decrement with expiring holds; slot capacity counted under an advisory lock. |
| 14 | Secret leakage | All secrets are server-only and validated at start-up in `server/env.ts`. Nothing secret is prefixed for browser exposure. Logs redact personal and payment data. |
| 15 | Refund error or fraud | Manager or admin only; re-authentication; database check against the amount received; idempotency key; audit log. |
| 16 | Staff account compromise | Two-factor authentication for staff roles; shorter session lifetime; session revocation; audit log of every change. |
| 17 | Abuse of scheduled-job endpoints | Shared secret required; jobs are safe to repeat. |
| 18 | Clickjacking and content sniffing | `frame-ancestors 'none'`, `X-Content-Type-Options`, strict referrer policy, HTTPS enforced. |
| 19 | Vulnerable dependencies | Minimal dependency list; committed lockfile; audit in continuous integration. |
| 20 | Personal data obligations (Nigeria Data Protection Act 2023) | Clear privacy policy; opt-in marketing; data collected only where needed; account deletion path ([§8.7](#87-account-deletion)); private handling of uploads. |

### 19.2 Logging

Structured logs carry a request id, the acting account id, and the action. They never contain passwords, tokens, full webhook payloads, card data, or full addresses. Staff actions are recorded separately in the audit log, which is permanent.

---

## 20. Edge cases

Each of these has a defined behaviour and a test in the phase that builds the feature.

**Catalogue and cart**

- A product is edited, unpublished, or deleted while in someone's cart → the line is flagged with the reason and excluded from the total until fixed.
- A variant or option is removed, or its price changes, between adding and paying → the cart shows the change; checkout uses the current price and tells the customer before payment.
- The same product is added twice with different options → separate lines. With identical options → quantities combine, capped at the maximum.
- A guest cart merges into an account cart that already has items → merged by the rule in [§9.3](#93-cart).
- Cart cookies are cleared or the cart expires → empty cart, no error.
- Stock runs out between cart and checkout → the customer is told which item and how many remain.

**Scheduling and delivery**

- Items with different lead times in one cart → the earliest date follows the longest.
- An order is placed just before or after the daily cut-off, or around midnight → evaluated in Lagos time on the server.
- The chosen slot fills while the customer is completing the form → checkout asks for another slot and keeps everything else entered.
- Closed days and holidays → not selectable, and rejected by the server if submitted anyway.
- A cart mixes pickup-only and delivery-capable items, or includes items excluded from the chosen zone → explained before payment.
- A zone's minimum order is not met → explained with the amount remaining.
- Settings change (a zone's fee, a slot's hours) after an order is placed → the order keeps what it was sold with.

**Payment**

- The webhook arrives before the customer returns, after, twice, or never → the same result every time.
- The customer closes the tab on the payment page → order stays pending, one reminder, then expiry.
- Payment arrives after expiry or cancellation → revived if still fulfillable, otherwise flagged for refund.
- Underpayment, overpayment, wrong currency → held for staff review, never silently accepted.
- Two attempts both succeed → the second is flagged for refund.
- Paystack is unreachable when initialising → the order is kept and payment can be retried.
- A coupon expires or hits its limit between applying and paying → caught at order creation; the customer sees the new total before being charged.
- A coupon reduces the total to zero, or to below the provider's minimum → handled as in [§10.2](#102-order-creation-in-detail).
- A partial refund, then another → the database prevents refunding more than was received.
- A refund fails at the provider → shown to staff with the reason; the order's totals are unchanged.

**Accounts**

- A guest checks out with an email that belongs to an account → the order attaches only once that email is verified.
- A customer registers after ordering as a guest → earlier guest orders with that verified email appear in their history.
- A customer requests deletion → handled as in [§8.7](#87-account-deletion).
- Phone numbers typed as `0803…`, `803…`, or `+234 803…` → normalised to one international format.

**Custom orders**

- The event date is too close → the form explains the minimum notice and offers to contact the bakery.
- A customer opens an outdated quotation link → shown that it was replaced, with the current one.
- A quotation is accepted twice → one order.
- A quotation expires → cannot be accepted; staff can reissue.
- The deposit is paid and the customer cancels → refund follows the published policy and is processed by staff.
- Images are uploaded and the form is abandoned → cleaned up within a day.

**Operations**

- Two staff members update the same order → the second is told it changed.
- MongoDB is slow or briefly unavailable → cached storefront pages keep serving; cart and checkout show a clear "try again" message; order history, which lives in PostgreSQL, is unaffected.
- An email fails to send → retried; the confirmation page and account always show the order regardless.
- A product is deleted after being reviewed or ordered → orders are unaffected; its reviews are hidden.

**Layout**

- A 60-character product name, a seven-figure price, and a long email address at 250px → wrap or truncate as designed, never overflow.

---

## 21. Testing strategy

| Level | Tooling | Runs against |
|---|---|---|
| Unit | Vitest | Pure functions: no database, no network |
| Integration | Vitest | Real PostgreSQL and MongoDB in Docker; Paystack replaced at the provider interface by a scripted fake |
| End-to-end | Playwright | The running application with seeded data, across the viewport matrix |
| Manual | Checklist | Paystack test mode with test cards and a real webhook delivery, before launch |

Coverage of the brief's list:

| Area | Unit | Integration | End-to-end |
|---|:-:|:-:|:-:|
| Product creation and editing | schema validation | repository, cache invalidation | admin creates, edits, publishes; storefront reflects it |
| Product availability | availability rules | stock holds | sold-out and unavailable states |
| Category filtering, search | query builders | queries with indexes | shop filters, URL state, no reload |
| Product customisation | pricing engine, option validation | — | configure a cake; price updates; cart shows choices |
| Cart operations | merge rules | guest and account carts, expiry | add, edit, remove, persist, merge on login |
| Pricing | every rule, rounding, discount allocation | — | totals match across cart, checkout, confirmation, email |
| Checkout, order creation | validation | full orchestration, idempotency, snapshots | complete purchase on a 250px screen |
| Payment verification | result mapping, signature | every row of the table in [§10.6](#106-applying-a-payment-result) | success, failure, pending |
| Webhook idempotency | — | same event delivered five times; out-of-order events; bad signature | — |
| Refunds | limits | full, partial, repeated, failed | staff issues a refund |
| Authentication | — | sessions, reset, verification | register, login, logout, reset |
| Role permissions | the permission matrix | each protected action called as each role | staff cannot open admin-only screens |
| Admin order management | state machine | transitions, history, concurrency | staff moves an order through its states |
| Custom order workflow | — | inquiry → quotation → revision → acceptance → deposit → order | full journey |
| Delivery | lead time, cut-off, slots, zones | capacity under concurrency | date picker shows only valid choices |
| Mobile layouts | — | — | every route at every width: no horizontal overflow, key elements visible, accessibility checks |
| Security | input schemas | cross-account access attempts, rate limits, upload verification | — |

Rules for the suite:

- A snapshot test proves [§8.1](#81-rule-1--copy-never-join): create an order, delete its product from MongoDB, and confirm the order still renders and totals identically.
- Concurrency tests run real parallel requests for the last unit of stock, the last slot, and the last coupon use.
- Tests assert on outcomes in the database, not on the fake provider having been called.
- Continuous integration runs lint, type checking, unit, and integration tests on every change, and the end-to-end suite before each phase is reported complete.

---

## 22. Environments and operations

### 22.1 Environments

| Environment | Application | PostgreSQL | MongoDB | Paystack | Email |
|---|---|---|---|---|---|
| Local | `pnpm dev` | Docker | Docker (single-node replica set, so transactions work) | Test keys | Logged to console |
| Test | Vitest and Playwright | Docker, separate database | Docker, separate database | Scripted fake | Captured in memory |
| Preview | Vercel preview | Neon branch | Atlas, staging database | Test keys | Resend, test domain |
| Production | Vercel | Neon main | Atlas, production database | Live keys | Resend, verified domain |

### 22.2 Hosting notes

- **Co-location.** The Vercel function region, the Neon region, and the Atlas region should be the same or adjacent. For customers in Nigeria, a European region is the closest that all three providers commonly offer; the exact region is confirmed against each provider's current free-tier list in Phase 2.
- **PostgreSQL connections.** The application connects through the host's pooled endpoint; migrations use the direct endpoint. Free-tier serverless Postgres sleeps when idle, so the first request after a quiet period is slower.
- **MongoDB connections.** One client per server instance, cached across requests, with a small pool.
- **Scheduled jobs** (Vercel Cron): outbox sweep and pending-payment re-verification every few minutes; order expiry every ten minutes; daily reconciliation, upload clean-up, quotation expiry, review requests, and low-stock digest. On the Hobby plan these can run only once a day, which is why the design also processes work immediately and on demand ([§8.3](#83-the-outbox), [§10.8](#108-pending-and-expired-payments)). Nothing depends on a job for correctness, only for promptness.

### 22.3 MongoDB Atlas Free Tier limits

The free tier offers 512 MB of storage on shared hardware, a capped number of connections and operations per second, and **no built-in backups**. (Exact figures are confirmed against Atlas's current documentation in Phase 2.)

How the design stays within it:

- Storefront pages are served from cache, so browsing rarely queries MongoDB.
- Documents are small: no images, no order history, no logs.
- Carts and notifications delete themselves on expiry.
- A nightly job exports every collection to private storage, and a restore procedure is documented and rehearsed before launch.
- Nothing financial lives there. Losing MongoDB data would mean re-entering catalogue and content, never losing an order or a payment.

Upgrade to a paid tier when storage passes about 60% or when throttling shows in logs. No code changes are needed.

### 22.4 Environment variables

Names only; values live in Vercel and in a local `.env` file that is never committed.

`DATABASE_URL`, `DIRECT_DATABASE_URL`, `MONGODB_URI`, `MONGODB_DB`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, `PAYSTACK_SECRET_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `RESEND_API_KEY`, `EMAIL_FROM`, `CRON_SECRET`.

The application validates all of them at start-up and refuses to boot with any missing or malformed.

### 22.5 Monitoring

Vercel logs and analytics from day one. The admin overview shows system health that matters to the business: failed outbox events, payments needing review, open reconciliation items, pending refunds. An error-tracking service can be added in the final phase if wanted.

---

## 23. Out of scope for version 1

Recorded so that their absence is a decision, not an oversight. None is blocked by the architecture.

- Multiple currencies and languages
- Loyalty points, gift cards, subscriptions
- Automatic ingredient deduction from recipes
- Live rider location tracking
- SMS and WhatsApp API notifications (a "chat on WhatsApp" link is included)
- Pay-on-delivery as a customer-selectable option (staff can record manual payments)
- A blog or journal
- Point-of-sale integration
- Native mobile apps

---

## 24. Inputs needed from the business

| Needed | For | Until provided |
|---|---|---|
| Logo and any brand marks | Phase 2 | A typographic wordmark in Fraunces |
| Business address, city, phone, WhatsApp number, email, opening hours, social links | Phase 5 and Phase 12 | Clearly marked placeholders |
| Product list with prices, sizes, options, and photographs | Phase 4 | Sample bakery products marked as samples |
| Delivery areas with fees, pickup address, lead times, daily cut-off | Phase 7 | Sample zones marked as samples |
| VAT handling (A6) | Phase 7 | Tax off |
| Paystack account: test keys, later live keys | Phase 8 | Cannot test real payments without at least test keys |
| Cloudinary account | Phase 4 | Image upload cannot be exercised |
| MongoDB Atlas and Neon accounts (or permission to create them) | Phase 2 for hosted environments | Local Docker databases |
| Domain name and Resend account | Phase 8 for email, Phase 13 for launch | Emails logged locally |
| Refund and cancellation policy, privacy policy, terms | Phase 12 | Draft templates marked as drafts |
| Names and roles of staff who need dashboard access | Phase 3 | One admin account |

---

## Appendix — Phase 1 checklist

| # | Brief item | Where |
|---|---|---|
| 1–3 | Inspect the repository, framework, dependencies, files | [§1](#1-repository-assessment) |
| 4 | Identify reusable components | [§1](#1-repository-assessment), [§16.6](#166-shared-components) |
| 5 | Assess the current codebase | [§1](#1-repository-assessment) |
| 6 | Project architecture | [§3](#3-system-overview), [§4](#4-technology-decisions), [§5](#5-project-structure) |
| 7 | Route structure | [§6](#6-route-structure) |
| 8 | Database models | [§7](#7-data-architecture) |
| 9 | MongoDB collections | [§7.2](#72-mongodb-collections), [§7.3](#73-the-product-document) |
| 10 | PostgreSQL schema | [§7.4](#74-postgresql-schema) |
| 11 | Authentication | [§12](#12-authentication-and-access-control) |
| 12 | Role-based access control | [§12.4](#124-roles-and-permissions), [§12.5](#125-where-checks-happen) |
| 13 | Payment architecture | [§10](#10-checkout-orders-and-payments) |
| 14 | Cross-database consistency | [§8](#8-cross-database-consistency) |
| 15 | UI design system | [§2](#2-design-reference-study), [§16](#16-ui-design-system), [§17](#17-responsive-strategy) |
| 16 | Development phases | [ROADMAP.md](ROADMAP.md) |
| 17 | Security risks | [§19](#19-security) |
| 18 | Edge cases | [§20](#20-edge-cases) |
| 19 | `ARCHITECTURE.md` | This file |
| 20 | Implementation roadmap | [ROADMAP.md](ROADMAP.md) |
