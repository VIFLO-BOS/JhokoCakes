# Jhoko Cakes — working conventions

Premium bakery e-commerce: storefront, customer accounts, admin dashboard. One Next.js app.
`ARCHITECTURE.md` is the design reference; read the sections for the area you are touching.

## Environment constraints on this machine

- **Do not install packages.** The network is about 5–15 KB/s. Use only what is in `package.json`. If something seems to need a new package, write the small piece by hand or report it.
- **Memory is tight.** Do not start your own dev server and do not run `next build` unless your brief says so. One shared dev server runs on **http://localhost:3000**; use it for visual checks.
- Windows. Shell is Git Bash; paths in commands use forward slashes.

## Commands

| | |
|---|---|
| Type check | `pnpm typecheck` (whole project; filter to your files with `| grep "src/your/path"`) |
| Lint | `pnpm lint` |
| Unit / integration tests | `pnpm test:unit` / `pnpm test:integration` |
| End-to-end tests | `pnpm test:e2e` |
| Seed sample data | `pnpm seed` |
| Sync MongoDB indexes and validators | `pnpm mongo:sync` |
| Run a script in `scripts/` | `node scripts/run.mjs <name>` |
| Look at a page | `node C:/Users/user/.claude/skills/browser-automation/browser.mjs <url> --screenshot <png>` then Read the PNG |

Databases: PostgreSQL in Docker on `localhost:5433` (`jhoko`, test db `jhoko_test`); MongoDB service on `localhost:27017` (`jhoko_cakes`, test db `jhoko_cakes_test`).

## Stack as built

Next.js 15.5 (App Router, React 19.3, TypeScript 5.9 strict with `noUncheckedIndexedAccess`), Tailwind CSS 4.3, Radix primitives, Framer Motion 12, React Hook Form 7 + Zod 4, Better Auth 1.7 (Prisma adapter), Prisma 6.19 on PostgreSQL, MongoDB native driver 6, Vitest 3, Playwright 1.64.

Next 15 specifics: `params` and `searchParams` are Promises (`const { slug } = await params`). Request interception is `src/middleware.ts`.

## Layout of the code

```
src/app/            Routes only. Thin: parse input → call a module → render.
  (site)/           Public pages (full nav + footer)
  (checkout)/       cart, checkout, order-confirmation, track-order, pay (reduced chrome)
  (auth)/           login, register, password reset, verification
  (account)/account Customer dashboard
  (admin)/admin     Staff dashboard
src/components/
  ui/               Generic primitives (button, input, dialog, sheet, tabs…)
  forms/            Field wrappers and form helpers
  data/             ResponsiveTable, StatusBadge, EmptyState, Pagination, PageHeader, Money…
  brand/            SectionHeading, FramedMedia, ArrowButton, PricePill, Logo
  product/          ProductCard and product-page pieces
  layout/           Site, account and admin shells
src/modules/<domain>/
  types.ts          Zod schemas and types. NO server imports: safe for client components.
  index.ts          Server-side queries and commands. Starts with `import "server-only"`.
src/server/         Infrastructure: env, db clients, auth, action wrapper, cache, email, outbox, media
src/lib/            Small isomorphic helpers: money, dates, phone, utils, result, site, media
```

## Rules that are not negotiable

1. **The server decides every price.** Never trust an amount from the browser. Carts store selections, not prices.
2. **Money is integer kobo.** Use `formatMoney` / `<Money>`; parse staff input with `parseNaira`. No floats.
3. **Dates:** the business runs on Lagos time. Calendar dates are `"YYYY-MM-DD"` strings; use `src/lib/dates.ts`. Never call `toLocaleDateString` for display.
4. **PostgreSQL holds money and orders; MongoDB holds catalogue, content, carts, profiles, settings.** Orders never read the catalogue after creation (they carry snapshots).
5. **Every Server Action is built with `action()`** from `@/server/action` and returns `ActionResult<T>`. It never throws to the client. Access is `"public"`, `"user"`, or a permission name from `@/server/auth/permissions`.
6. **Authorise on the server, every time.** Pages use `requireUser()` / `requireStaff("permission")` from `@/server/auth/session`. Customer data is always queried by the session's user id, never by an id from the request alone.
7. **No database code in `src/app` or `src/components`.** Queries live in modules.
8. **Validate all input with Zod** before it reaches a database. Never pass request objects into MongoDB filters.
9. **Nothing fake.** Every button performs its action, every table shows real data, every figure comes from the database. If a feature depends on something not built or not configured, show an honest notice; never a dead control or invented number.
10. **No raw HTML rendering** of stored text (`dangerouslySetInnerHTML` is banned for user/staff content). Descriptions are plain text split on blank lines; policies use `<Markdown>` from `@/components/data/markdown`.
11. Staff changes to data call `audit()` from `@/server/audit`; catalogue/content/settings writes call `invalidate()` with the right tags from `@/server/cache`.

## Patterns

**Page (server component):**

```tsx
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireStaff("order:read");
  const { id } = await params;
  const order = await getOrderForStaff(id);
  if (!order) notFound();
  return <OrderDetail order={order} canManage={can(user, "order:manage")} />;
}
```

**Server Action file** (`actions.ts` beside the page, or `src/modules/<domain>/actions.ts`):

```ts
"use server";
import { action } from "@/server/action";
export const saveZone = action(
  { name: "delivery.saveZone", access: "delivery:configure", input: deliveryZoneInputSchema },
  async ({ input, user, ip }) => { /* call module, audit(), invalidate() */ },
);
```

**Calling an action from a client component:**

```tsx
const [pending, start] = useTransition();
start(async () => {
  const result = await saveZone(values);
  if (!result.ok) { applyActionErrors(form, result); toast.error(result.message); return; }
  toast.success("Zone saved");
  router.refresh();
});
```

**List pages are URL-driven:** search, filters, sort and page live in `searchParams`; changing one calls `router.replace` inside a transition. No client-side data stores.

## Design system (see `src/styles/globals.css`)

The storefront reproduces the ClipCut template in gold: a warm black page ("noir") where gold is used like light. A customer layout wraps its content in `<div data-theme="noir">`. **Admin has no wrapper and stays light** (so do emails).

- Noir colours (new customer code uses only these): surfaces `noir` (page), `noir-sunken` (wells, inputs), `noir-raised` (cards, panels, sheets), `noir-tile` (tag pills, tiles), `paper` (the one pale fill: the cart pill). Text `fg` (headings), `fg-80` (body), `fg-60` (leads, links; the floor for normal text), `fg-45` (fine print, 14px and up). Hairlines `hair-05`, `hair-10`, `hair-12`, `hair-16`, `hair-35` (form controls), `hair-warm`, `hair-gold-soft`, `hair-gold`, `hair-gold-strong`. Gold, light to dark: `gold-hi`, `gold-light`, `gold-bright` (focus ring, dots, link hover), `gold`, `gold-shade`, `gold-deep`, `bronze` (never text). `gold-ink` is the only label colour on a gold or paper fill. Glows are `rgb(var(--glow) / a)`. Flat gold only on shapes of 12px or less; anything larger is the ramp (`btn-gold`). One filled gold button per screenful.
- Light colours (admin, and customer code not yet rebuilt): `ivory` (page), `white` (cards), `blush`, `champagne`, `champagne-ink` (accent text), `cocoa` (secondary text), `espresso` (primary text), `deep` (primary buttons), `muted`, `line` / `line-strong`, `ivory-deep`, `blush-soft`, status `success|warning|danger|info` each with a `-soft` background. Inside the noir scope these names are remapped to dark values, so untouched code turns dark (`bg-white text-espresso` becomes a raised card, `bg-deep text-ivory` a paper pill). The few combinations the remap gets wrong are listed above the scope in `globals.css`.
- Font, for the whole app: Figtree, weights 400 to 600, through `font-display` (headings, names, prices, the big footer word) and `font-sans` (everything else). Figtree has no naira sign: a one-character companion font, declared at the top of `globals.css`, draws it. Display type is never heavier than 500. No uppercase, no positive letter-spacing, no serif.
- Type utilities (a calm scale in the manner of Supabase: at the widest the h1 is 56px, an h2 40px, a lead 18px; noir body text is 15px, nav and footer links 14px, form controls always 16px; the four largest step at 810px, 1080px and 1440px, and all are eased down below 390px): `text-hero` (the h1), `text-section` (every h2, big prices), `text-panel`, `text-card-title-lg`, `text-card-title`, `text-item-title`, `text-numeral`, `text-lead`, `price-figures`. Gradient text: `text-gilt` (the last word of a card title), `text-foil` (prices), `text-foil-numeral` (numerals); never on an h1 or h2. Older, for admin and pages not yet rebuilt: `text-display`, `text-h1`, `text-h2`, `text-h3`, `text-title`, `text-body-lg`, `text-eyebrow` (capitals in admin only: the noir scope removes them, and a customer layout that is still light removes them with `data-eyebrow="plain"` on its root element).
- Layout utilities: `container-site` (1152px), `container-site-narrow` (960px), `section-space` (the gap above every section: 80px, 96px from 360px, 120px from 810px), with the variables `--gutter` (20px on phones, 30px from 810px, 40px from 1080px, 64px from 1440px), `--nav-top`, `--nav-pill`, `--nav-h`. Older: `container-page`, `container-narrow`, `section-y`, `section-y-sm`. Both: `scroll-x`, `media-frame`, `break-anywhere`.
- Radii: noir uses 16px for cards, panels and FAQ rows, 8px inside a card, 12px for inputs, full for buttons, pills, chips and the navigation. `rounded-card` and `rounded-media` are 28px and 20px in admin, 16px and 8px in the noir scope; `rounded-panel` is 16px, `rounded-control` 12px.
- Surfaces and effects (noir): `card-noir` with `glow-foot`, `glow-strong` or `glow-dual`; `rule-fade`, `rule-fade-start`; `btn` with `btn-gold`, `btn-outline`, `btn-ghost` or `btn-paper`; `tag-pill`; backdrops `hero-bg`, `hero-orb`, `beam`, `closing-bg`, `panel-bg`, `curtain-bands`, `grain`; `nav-glass` (dark glass for small floating bars such as the shop's category bar; the site navigation has a dark glass of its own). Borders are 1px. Cards have no drop shadow (`shadow-card` draws nothing inside the scope); `shadow-overlay` is for sheets, dialogs and menus. Backdrop blur is for the navigation only.
- Motion: entrances run once, are quick and never make anyone wait: under a second, started as the element comes into view (`BlurText`, `Reveal`, `RevealGroup`, `GlowEnter`, `CountUp`; pass any delay you compute by hand through `pace()` from the same file); hover effects last up to 0.3 seconds; the only loops are `Ticker` and the star twinkle (`StarField twinkle`), and both pause off screen; `SmoothScroll` eases the wheel on `(site)` pages. Reduced motion is honoured everywhere: CSS is handled globally, a storefront page wraps its content in `MotionRoot`, and your own Framer Motion code uses `useReducedMotion`. Anything that starts invisible carries `data-reveal`: the stylesheet shows it at once under reduced motion and while keyboard focus is inside it, and a `<noscript>` rule shows it when JavaScript is off. Such an entrance uses only opacity, `transform` and `filter`, and ends with all three at rest.
- Copy: no em-dash or en-dash in anything a person can see (use a comma, a colon, "to" for ranges, or brackets), no dash-shaped ornaments (round dots instead), no sparkle icons, no emoji. Plain wording, as said to a customer at the counter: what it is, what it costs, when it arrives, what to do next. Headings, labels and buttons are **sentence case**, with no full stop and no exclamation mark.
- Breakpoints: base is **250px**; `2xs` 320, `xs` 480, `sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536, `3xl` 1920.

## Responsive rules (smallest supported width: 250px)

- Write the 250px layout first; add breakpoints upward. Content width at 250px is 226px.
- **No horizontal page scroll at any width.** Wide content scrolls inside its own container.
- Touch targets at least 44px. Form controls 16px text (prevents iOS zoom).
- Tables use `ResponsiveTable`: a real table from `md` up, stacked labelled cards below.
- Side-by-side button pairs stack full-width below `2xs`/`xs`.
- Long values (names, emails, references, `₦1,250,000`) must wrap or truncate deliberately: `break-anywhere`, `truncate`, or `line-clamp-*`.
- Components placed in differently sized slots use container queries (`@container`, `@xs:` etc.), not viewport breakpoints.

## Accessibility

Semantic HTML first; one `h1` per page; real `<label>`s; errors linked with `aria-describedby`; visible focus (global ring); icon-only buttons need `aria-label`; images need meaningful `alt` (empty for decoration).

## Working alongside other agents

Several agents may edit this repo at once. Stay inside the files your brief assigns. Do not edit `prisma/schema.prisma`, `package.json`, `src/styles/globals.css`, `src/server/**`, or another area's files; if you need a change there, say so in your report. `pnpm typecheck` covers the whole project, so errors outside your files may be someone else's work in progress: fix only your own.

## What already exists (use it; do not rebuild it)

**Demo accounts** (password `JhokoCakes2026!`): `admin@`, `manager@`, `staff@`, `customer@jhokocakes.test`.
**Local services:** dev server `http://localhost:3000`; Paystack simulator `http://localhost:4010` (its payment page offers success / decline / underpay / overpay / abandon; development only).
**Emails** in development are written to `.data/mail/*.html` and logged in the `email_log` table.

### Components

| Import | What |
|---|---|
| `@/components/brand/media-image` → `MediaImg` | **The only way to render a stored image.** Props: `image` (MediaImage), `sizes`, `fill?`, `priority?`, `alt?`. Never use `next/image` directly with stored images. |
| `@/components/brand/logo` → `Logo`, `LogoLink`, `BrandSymbol`, `CategoryGlyph` | The bakery's own logo, a gold picture on a clear background (files in `brand/assets`, cut from the supplied artwork). `size` sets the height and the width follows: nav (32px in the 72px bar and never under 28px, so it can never change the bar), sm 32px, md 56px, lg 40px. Never redraw, recolour or stretch it, and give it a dark backing where something gold can be behind it. `LogoLink` links to `/`. `BrandSymbol` is the logo's "J" alone, for small round spots; the browser and home-screen icons use it too. |
| `@/components/noir/*` | The storefront primitives. `tag-pill` → `TagPill`; `section-header` → `SectionHeader` (`id`, `tag`, `title`, `lead`, `align`: center, split, left; `leadStrong`, `action`, `size`, `leadClassName`); `pill-button` → `PillLink`, `PillButton` (`variant`: gold, outline, ghost, paper; `arrow`; `full`), `ArrowDisc` (`tone`, `size`; put `data-arrow-host` on a card so the disc answers to it); `surface` → `GlowCard` (`glow`, `tone`, `as`), `Lozenge`, `GoldDot`; `backdrops` → `StarField` (`count`, `seed`, `twinkle`, `glints`, `clear`: the box the glints keep out of), `HeroOrb`, `Beam`; `faq-rows` → `FaqRows` (`items`, `defaultOpenId`, `headingLevel`); `ticker` → `Ticker` (`label`, `speed`, `direction`, `gap`, `pauseOnHover`, `fade`); `smooth-scroll` → `SmoothScroll` (already mounted in the `(site)` layout). |
| `@/components/motion/reveal` (client) | `MotionRoot` (wrap a storefront page), `Reveal` (a block rises in once; `onLoad` for the first screen; `spring`: slow, slide, med, or snap for the short rise with `y={30}`), `RevealGroup` + `RevealItem` (staggered rows and grids), `BlurText` (headings and short leads sharpen word by word; `mode`: view or load; `unit`: word, block for gradient text, char for small labels), `CountUp` (`value`, `prefix`, `suffix`, `duration`: a real figure counts up once), `GlowEnter`, `Parallax` (`distance`), and the constants `EASE_SOFT`, `springSlow`, `springSlide`, `springMed`, `springSnap`, with `TEMPO` and `pace()` (delays are written at the template's timing and paced). |
| `@/components/product/product-card` → `ProductCard`, `ProductGrid`, `ProductCardSkeleton` | The mandatory card design. `size`: compact (the default, for grids) or large (a feature row such as the home page's best sellers). `ProductGrid` is 1 / 2 (from 480px) / 4 (from 1024px) columns; `dense` (3 from 1280px) for beside a sidebar. |
| `@/components/cart/cart-context` → `useCart()` | `count`, `setCount(n)`, `openCart()`, `user`, `refresh()`. After any cart change call `setCount(result.data.itemCount)`. |
| `@/components/media/image-uploader` → `ImageUploader` | Signed direct upload. Props: `purpose`, `value`, `onChange`, `max`, `withAlt`, `withFocus`, `sortable`. Purposes: product, category, content, gallery, testimonial (staff); inquiry, cart-reference (customers, private). |
| `@/components/orders/order-parts` → `OrderItems`, `OrderTotals`, `OrderProgress`, `OrderHistory` | Take `OrderView` data. Use on every page that shows an order. |
| `@/components/ui/*`, `@/components/forms/*`, `@/components/data/*` | Primitives, form fields (`useZodForm`, `TextField`, `MoneyField`, `applyActionErrors`), `ResponsiveTable`, `StatusBadge`, `PageHeader`, `Pagination`, `SearchInput`, `FilterSelect`, `EmptyState`, `ConfirmDialog`, `Markdown`, `Paragraphs`, `Money`, `StatTile`, `DefinitionList`. Read a file before using it. |
| `@/components/home/front/*` | The home page, slot by slot: the reference for how the storefront primitives are used, section spacing and motion. Inner pages use the same pieces (`content/page-intro`, `account/account-header`, `checkout/flow-header`). The film behind the hero is `hero-film.tsx` with `public/hero/*.mp4` and two stills in `assets/`; its header comment says how to change it. Phones, reduced motion and data saving get the still. The carousel's pause button stops the film too (`hero-paused.ts`). |

### Modules (server-side unless noted)

| Module | Key exports |
|---|---|
| `@/modules/catalog` | `listCategories`, `getCategoryBySlug`, `listProductCards(filters)`, `listProductCardsByIds`, `getProductBySlug`, `getProductById`, `getRelatedProducts`, `getBoughtTogether`, `getPriceRange`, `getLiveStock`, `listProductSlugs`; staff: `adminListProducts`, `createProduct`, `updateProduct(id, input, expectedVersion)`, `setProductStatus`, `setProductBadges`, `setVariantStock`, `duplicateProduct`, `deleteProduct`, category CRUD and `reorderCategories`, option templates, `listLowStock`, `listProductOptions`. Types in `@/modules/catalog/types`. |
| `@/modules/pricing/engine` (isomorphic) | `priceLine`, `applicableGroups`, `choiceBounds`, `defaultSelections`, `computeTotals`, `priceLabel`. Use in the browser for price previews only. |
| `@/modules/cart` and `@/modules/cart/actions` | `getCartView`; actions `getCart`, `addItem`, `updateItem`, `removeItem`, `applyCouponCode`, `removeCouponCode`, `acknowledgePrices`. All return `CartView`. |
| `@/modules/scheduling` | zones, slots, closures, pickup locations (list, save, delete), `getScheduleConfig`, rules `availability`, `slotsForDate`, `quoteDelivery`. |
| `@/modules/checkout` | `getCheckoutOptions({ method, zoneId, date })`, `placeOrder(input)` returning `{ orderId, orderNumber, next }`. Schema `checkoutInputSchema`. |
| `@/modules/orders` | `getOrderForCustomer`, `getOrderByAccess({ orderId or orderNumber }, { userId, token })`, `findTrackPath`, `listOrdersForCustomer`, `getOrderForStaff`, `listOrdersForStaff`, `listUpcomingOrders`, `transitionOrder`, `cancelOrder`, `updateFulfilment`, `addOrderNote`, `linkGuestOrdersToUser`, `getCustomerOrderStats`; state helpers in `@/modules/orders/state` (isomorphic); types in `@/modules/orders/types`. |
| `@/modules/payments` | `startPayment(orderId)`, `verifyPayment(reference)`, `reverifyOrderPayments(orderId)`, `recordManualPayment`, `acceptReviewedPayment`, `requestRefund`, `runReconciliation`, `resolveReconciliationItem`, `paymentsConfigured()`. Read-only list and detail queries for the dashboard are NOT written yet. |
| `@/modules/promotions` | `listCoupons`, `getCoupon`, `createCoupon`, `updateCoupon`, `setCouponActive`, `deleteCoupon`, `listCouponUsage`; `couponState` and `couponInputSchema` in `types`. |
| `@/modules/customers` and `/actions` | `getProfile`, addresses, wishlist, notifications, `addAdminNote`, `getProfilesByUserIds`, `deleteCustomerData`; actions `saveProfile`, `saveMyAddress`, `deleteMyAddress`, `makeDefaultAddress`, `toggleWishlistItem`, `removeWishlistItem`, `markNotifications`, `saveReview`. |
| `@/modules/reviews` | `getProductReviews(productId)`, `listReviewable(userId, orderId?)`, `submitReview`, `listReviewsForModeration`, `moderateReview`, `replyToReview`, `deleteReview`, `countPendingReviews`. |
| `@/modules/content` and `/actions` | `getContent(key)`, `getContentForEdit`, `saveContentDraft`, `publishContent`, `discardContentDraft`; testimonials, FAQs and gallery: list, save, delete, `reorderContentItems`; contact messages; newsletter; actions `subscribe`, `sendContactMessage`. |
| `@/modules/settings` | `getSettings(key)`, `getAllSettings`, `updateSettings(key, value, userId)`; keys: business, hours, orderPreparation, tax, payments, notifications. |
| `@/modules/custom-orders/quotations` | `saveQuotation`, `sendQuotation`, `withdrawQuotation`, `getQuotation`, `getQuotationForInquiry`, `getQuotationByLink(token)`, `acceptQuotation(token)`, `declineQuotation(token, reason)`, `quotePath`, `listQuotationRevisions`, `countOpenQuotations`. Inquiry functions are NOT written yet. |
| `@/server/auth/session` | `getCurrentUser`, `requireUser(next)`, `requireStaff(permission)`. `@/server/auth/permissions`: `can(user, permission)`, `PERMISSIONS`, `ROLE_LABELS`. `@/server/auth/provision`: `provisionAccount`. `@/lib/auth-client`: `authClient`, `signIn`, `signUp`, `signOut`. |
| `@/server/media` and `/actions` | `privateImageUrl(asset)` for customer uploads; `claimUploads(publicIds)` when a form saves uploaded images. |
| `@/server/outbox/enqueue` and `dispatch` | `enqueueNow([...])`, `emailEvent`, `staffEmailEvent`, `outboxEvent`; `drainAfterResponse(id)` after an action that enqueues. Email templates in `@/server/email/templates`. |
| `@/server/audit` | `audit({ actor, action, entityType, entityId, summary, changes, ip })` for every staff change. |

### Notes that save time

- `cn()` understands the type utilities (`text-h2`, `text-eyebrow` and so on). Prices use the `price-figures` utility (weight and tabular figures), not a `text-*` class.
- An aspect ratio combined with a `min-height` makes an element wider than its container. Use `FramedMedia ratio="none"` with `w-full` when you set a height.
- Seeded testimonials and gallery items are samples (`isSample`); show a "Sample" badge where they appear, as the homepage does.
- Product descriptions and FAQ answers are plain text: render with `<Paragraphs>`. Policies are restricted Markdown: render with `<Markdown>`.
- A Server Action built with `action()` and no `input` is called with no arguments.
