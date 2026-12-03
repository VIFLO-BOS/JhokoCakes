# Jhoko Cakes — Implementation Roadmap

| | |
|---|---|
| **Status** | Phase 1 complete. Phase 2 has not started and will not start without approval. |
| **Date** | 1 December 2026 |
| **Companion document** | [ARCHITECTURE.md](ARCHITECTURE.md) — section references below (§) point into it |

## How the phases work

- **One phase at a time.** Each phase ends with a report and stops for approval.
- **Each phase starts** by re-reading the architecture sections it touches, stating its exact scope, and listing what it depends on.
- **Each phase ends** with a report of: files created and changed, what was tested and the results, known issues, what is complete, and what remains.
- **"Complete" means built and tested.** A feature that has not been exercised by a passing test or a recorded manual check is reported as not complete.
- **Vertical slices.** Each phase delivers something that works end to end and can be seen running, not a layer that only pays off later.
- **Nothing is stubbed to look finished.** A screen that depends on a later phase is not built until that phase.

The order is driven by dependencies: accounts before anything protected; the catalogue and its admin editor before the storefront, so that every product shown is real data; the cart before checkout; delivery rules before checkout can validate a date; payments before the dashboards that report on them.

## Overview

| Phase | Delivers | Depends on |
|---|---|---|
| 1 | Architecture and plan | — |
| 2 | Foundation: project, databases, design system, product card | 1 |
| 3 | Accounts, roles, and the three application shells | 2 |
| 4 | Catalogue: data model, admin product and category management, images | 3 |
| 5 | Storefront: home, menu, collections, product pages, SEO | 4 |
| 6 | Cart and wishlist | 5 |
| 7 | Delivery, scheduling, and promotions | 6 |
| 8 | Checkout, orders, and payments | 7 |
| 9 | Customer dashboard and reviews | 8 |
| 10 | Admin operations: orders, payments, refunds, customers, inventory, analytics | 8 |
| 11 | Custom Order Studio and quotations | 8, 10 |
| 12 | Content management, content pages, settings | 5, 10 |
| 13 | Hardening and launch | all |

---

## Phase 1 — Architecture and planning ✔

**Delivered:** [ARCHITECTURE.md](ARCHITECTURE.md) and this roadmap.

**Gate:** approve or amend the ten decisions in ARCHITECTURE §0.

---

## Phase 2 — Foundation

**Goal:** an empty but correctly built application, with both databases connected, the design system in place, and the product card finished.

**Scope**

- Read the current documentation for Next.js 16.4 (caching, request interception), Prisma 7.10 (configuration), and Better Auth 1.7 (admin plugin), and record any difference from the architecture before writing code.
- Project scaffold: Next.js, TypeScript 6.0, Tailwind 4, shadcn/ui with Radix, pnpm, ESLint, formatting, git repository.
- Folder structure and module boundaries from §5, including the `server-only` rule.
- Validated environment variables (§22.4).
- `docker-compose.yml` for local PostgreSQL and MongoDB (single-node replica set).
- Prisma connected with the infrastructure tables only: outbox, audit log, rate-limit buckets.
- MongoDB client, typed collection helpers, and the index-and-validator sync script.
- The Server Action wrapper (§5.1), typed results, logger, and rate limiter.
- Design tokens (§16.1–16.3), typefaces with the ₦ glyph check, and the automated contrast test.
- UI primitives restyled to the tokens: button variants, inputs, select, checkbox, radio, dialog, sheet, tabs, accordion, toast, badge, skeleton.
- Brand components: `SectionHeading`, `FramedMedia`, `ArrowButton`, `PricePill`, `Money`.
- **`ProductCard`**, built to the reference (§2.3) with the image carousel, all badge and action variants, and container-query behaviour.
- A style-guide page, available in development only, that shows every component and state using fixture data. (Fixture data appears nowhere else.)
- Test harness: Vitest, Playwright with the viewport matrix (§17), the horizontal-overflow assertion, and accessibility checks.
- Continuous integration running lint, type checking, and tests.

**Tests**

- Unit: money helpers, environment validation, rate limiter, action wrapper.
- End-to-end: the style-guide page at all eight widths — no horizontal overflow, product card matches its specification at each width, accessibility checks pass.

**Exit criteria**

- `pnpm build`, lint, type checking, and all tests pass.
- Both databases connect locally and migrations apply.
- The product card is reviewed against the reference image at 250px, 375px, and desktop.

**Needs from you:** approval of §0; logo if available.

---

## Phase 3 — Accounts, roles, and shells

**Goal:** people can register and sign in, staff roles are enforced, and the three layouts exist to hold later work.

**Scope**

- Better Auth with the Prisma adapter (§12.1): registration, login, logout, password reset, email verification.
- Email interface with the development logger and the Resend adapter (§14); templates for verification, reset, and welcome.
- Roles and the permission map (§12.4); `requireUser` and `can` helpers; the `create-admin` script.
- Two-factor authentication for staff roles.
- Request interception and layout guards (§12.5).
- Customer profile document created on first use (§12.1).
- Layout shells: site navigation and footer (floating pill navigation, mobile sheet); account shell; admin shell (sidebar, mobile menu). Shells contain only links to routes that exist at the end of this phase; later phases add theirs.
- Pages: `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/account/profile`, `/admin/team` (invite staff, change roles, revoke sessions).
- Audit logging of staff actions.

**Tests**

- Integration: registration, login, reset, verification, session revocation; the permission matrix called as each role; rate limits on the authentication endpoints.
- End-to-end: full register → verify → login → edit profile → logout journey at 250px and desktop; a customer is refused at `/admin`; a staff member is refused at admin-only screens.

**Exit criteria:** every row of the permission table that applies to existing features is enforced and tested; no way to reach a staff role without an admin.

**Needs from you:** names and roles of staff who need access.

---

## Phase 4 — Catalogue and its management

**Goal:** staff can create and manage every kind of product, with images, and the data model is proven against real examples.

**Scope**

- MongoDB collections with validators and indexes: `categories`, `products`, `optionTemplates` (§7.2, §7.3).
- Catalogue module: queries (by slug, by category, listing with filters and sort, search), commands (create, update, publish, archive, reorder), `minPrice` and `version` maintenance.
- Cloudinary: upload signing, post-upload verification, the image loader (§13.1, §13.2).
- Admin: categories (create, edit, delete with safeguards, reorder, image); products (create, edit, publish, archive, images with ordering and alt text, variants, pricing, availability, option groups and templates, featured and bestseller flags, related products, SEO fields); list with search, filters, and pagination.
- Cache tags and invalidation on every write (§15.2).
- Seed script with sample products covering each type and each option kind, marked as samples.

**Tests**

- Unit: product and option schemas; `minPrice` calculation.
- Integration: every catalogue query and command; validator rejects malformed documents; unique slug; archive hides from listings; cache invalidation fires.
- End-to-end: staff creates a cake with sizes, flavours, a message field, and an image upload, publishes it, edits its price, archives it; all admin screens at 250px.

**Exit criteria:** one cake, one small chops package, and one drink — each using the options the brief lists for its type (§7.3 table) — can be fully created through the admin with no developer involvement.

**Needs from you:** Cloudinary account; the product list and photographs as soon as available.

---

## Phase 5 — Storefront

**Goal:** the public site, browsable and fast, showing the real catalogue.

**Scope**

- Homepage with all fifteen sections from the brief, rendered from a content document seeded with default copy (editing arrives in Phase 12; the page already reads from the database).
- `/shop` and `/shop/[category]`: sticky category rail on desktop, sticky scrollable pills on mobile, section-based browsing, search, sort, price range, bestseller, new, and availability filters, URL-driven with no full reloads, pagination (§15.3).
- `/cakes`, `/small-chops`, `/drinks` collection pages.
- `/product/[slug]`: gallery, information, price, availability, descriptions, ingredients, allergens, preparation time, variants, option controls with live price preview, quantity, related products, bought-together. The add-to-cart and wishlist controls are added in Phase 6; this phase does not render inactive buttons.
- Loading, empty, error, and not-found states for every view.
- SEO baseline (§18): metadata, canonical addresses, structured data, sitemap, robots, social images.

**Tests**

- Unit: filter and sort parsing; price preview against the pricing engine.
- Integration: listing queries with each filter combination.
- End-to-end: browse, search, filter, sort, paginate, open a product, configure options; every public route at all eight widths; performance budget (§15.4) measured on a throttled profile.

**Exit criteria:** performance budget met on home and product pages; no horizontal overflow anywhere; structured data validates.

**Needs from you:** business details for the footer and contact information; brand story copy if available.

---

## Phase 6 — Cart and wishlist

**Goal:** a real, persistent cart that cannot be manipulated.

**Scope**

- The pricing engine in full (§9.2), with its complete unit test suite.
- `carts` collection; guest tokens; account carts; merge on sign-in; expiry (§9.3).
- Add, update quantity, edit options, remove; revalidation on every read; price-change and unavailable notices.
- Mini-cart drawer and `/cart` page with subtotal and empty state. (Discount, delivery, and tax lines are added in Phase 7 when those rules exist.)
- Add-to-cart on product pages and the product card's "Order now" action.
- Wishlist: add and remove on product pages; `/account/wishlist`.

**Tests**

- Unit: every pricing rule, rounding, and validation error; merge rules.
- Integration: guest and account carts; merge; expiry; revalidation after a product changes; a forged request carrying a price is ignored.
- End-to-end: add a customised cake, edit its options in the cart, reload, sign in and see the cart merge; cart drawer and page at 250px.

**Exit criteria:** no request shape can change what the server charges for a line.

---

## Phase 7 — Delivery, scheduling, and promotions

**Goal:** the rules that decide when, where, and for how much an order can be fulfilled.

**Scope**

- Collections and admin settings for delivery zones, time slots, closures, pickup locations, order preparation (lead times, cut-off, same-day), and tax (§7.2, §9.4).
- The availability function (§9.4): earliest date, same-day eligibility, slots, restrictions, minimum order.
- Coupons in PostgreSQL (§7.4): percentage, fixed, and free delivery; scope; dates; total and per-customer limits. Admin promotions screen: create, edit, deactivate, view usage.
- Cart totals completed: promo code entry, discount, delivery estimate, tax, total.
- `/delivery` information page generated from the live zone settings.

**Tests**

- Unit: lead time, cut-off, closures, same-day, slot generation, time-zone boundaries around midnight; every coupon rule; discount allocation across lines.
- Integration: zone minimums and restrictions; coupon validation against live data.
- End-to-end: staff creates a zone and a slot; a customer sees them reflected; promo code applies and is rejected correctly; settings screens at 250px.

**Exit criteria:** for any cart, the system can state the earliest valid date, the valid slots, and the exact total.

**Needs from you:** delivery areas and fees, pickup address, lead times, daily cut-off, VAT handling.

---

## Phase 8 — Checkout, orders, and payments

**Goal:** a customer can pay for an order, and the record of it is correct under every failure.

This is the highest-risk phase. It is built and reported in three steps, each tested before the next begins.

**Step A — orders without payment**

- PostgreSQL schema for orders, items, customisation snapshots, status history, deliveries, coupon redemptions (§7.4).
- Stock holds (§8.5).
- Order creation orchestration (§10.2) with idempotency, slot locking, and snapshots.
- Order state machine (§10.3).
- `/checkout` form: contact, fulfilment method, address or pickup location, date and slot, notes, review.

**Step B — payments**

- Schema for payments, payment events, refunds.
- Payment provider interface and the Paystack adapter (§10.4): initialise, verify, webhook parsing, refund, list.
- Webhook endpoint (§10.5) and `applyPaymentResult` (§10.6).
- `/order-confirmation` with server-side verification; `/pay/[orderId]` for retries.
- Outbox dispatcher and handlers (§8.3); scheduled jobs for sweep, re-verification, and expiry.

**Step C — after the sale**

- Order emails (§14).
- `/track-order` by number and contact detail, or private link.
- Guest order attachment to verified accounts (§12.3).
- Daily reconciliation job and its tables (§10.10).

**Tests**

- Unit: state machine; payment result mapping; signature verification.
- Integration: the full orchestration; double submission returns one order; snapshot survives product deletion; concurrent requests for the last stock unit, last slot, and last coupon use; every row of the payment-result table in §10.6; the same webhook delivered five times; a forged signature; payment after expiry; outbox retry and failure.
- End-to-end: complete purchase as a guest and as a customer at 250px and desktop; failed payment and retry; order tracking.
- Manual: Paystack test mode with test cards and a real webhook delivery to a preview deployment.

**Exit criteria:** every payment edge case in §20 has a passing test; a real test-mode payment confirms an order through both the return page and the webhook.

**Needs from you:** Paystack test keys; Resend account and sending domain.

---

## Phase 9 — Customer dashboard and reviews

**Goal:** customers can manage everything about their relationship with the shop.

**Scope**

- `/account` overview; `/account/orders` and order detail with timeline, items, payments, and reorder; `/account/addresses` (create, edit, delete, default); `/account/payments`; `/account/notifications`.
- In-app notifications raised from order events.
- Reviews: customers review products from completed orders, once per product (§7.2); display on product pages with rating summary; structured data when reviews exist.
- Account deletion request (§8.7).

**Tests**

- Integration: every account query is scoped to its owner (attempts with another account's ids fail); review eligibility; address limits.
- End-to-end: view orders, track one, save an address and use it at checkout, reorder, leave a review; every account screen at all widths.

**Exit criteria:** no account screen can display another customer's data.

---

## Phase 10 — Admin operations

**Goal:** staff can run the business from the dashboard using real figures.

**Scope**

- **Overview:** revenue, orders, pending, completed, cancelled, average order value, sales chart, bestsellers, low-stock alerts, upcoming orders, system alerts (§22.5). The pending-quotations tile is added in Phase 11, when quotations exist. Every figure has a written definition and is computed from PostgreSQL in Lagos time.
- **Orders:** search, filters, detail, status updates, cancellation, fulfilment management (date, slot, address, rider), payment view, customer view, printable receipt.
- **Payments:** transactions, statuses, provider references, failed payments, manual payment recording, refunds (full and partial with re-authentication), reconciliation screen.
- **Customers:** list, profile, order history, contact details, notes, lifetime spend.
- **Inventory:** items, stock movements, reorder levels (§9.5).
- **Reviews:** moderation queue, approve, reject, reply.

**Tests**

- Unit: analytics definitions against fixed data sets.
- Integration: refunds (full, partial, over-limit, repeated, failed); concurrent order edits; manual payments; each action as each role.
- End-to-end: staff moves an order from confirmed to completed; issues a partial refund; prints a receipt; every admin screen at 250px with tables as cards.

**Exit criteria:** every number on the overview can be traced to rows in the database by its definition; refunds cannot exceed what was received.

---

## Phase 11 — Custom Order Studio

**Goal:** the quotation-based path from a customer's idea to a paid order.

**Scope**

- `/custom-order` multi-step form with private image uploads (§11.1, §13.3).
- `inquiries` collection; PostgreSQL schema for quotations, items, and revisions.
- Admin custom orders: list, detail, assignment, status, messaging.
- Quotation builder: line items, delivery, discount, deposit, validity; send; revise with version history.
- `/quote/[token]`: view, accept, decline.
- Conversion to an order; deposit and balance payments through the Phase 8 payment path.
- `/account/custom-orders`; emails for each step; pending-quotations tile on the admin overview.
- Clean-up job for abandoned uploads.

**Tests**

- Integration: the full pipeline; acceptance twice yields one order; outdated version cannot be accepted; expiry; deposit then balance; upload verification and privacy (an unsigned request for an inspiration image fails).
- End-to-end: customer submits a request with images; staff quotes; customer accepts and pays the deposit; order appears in production; the form at 250px.

**Exit criteria:** a custom order can go from request to completed without leaving the platform and without touching the fixed-price product model.

**Needs from you:** deposit and cancellation policy for custom work; minimum notice period.

---

## Phase 12 — Content management and settings

**Goal:** staff control the site's words and pictures without a developer.

**Scope**

- Content editor: homepage sections (copy, images, order, visibility, which products each section features), announcement banner, brand story, footer.
- Gallery, testimonials, and FAQ management with ordering and publishing.
- Draft and publish for content documents.
- Pages: `/about`, `/gallery`, `/contact` (with a working message form), `/faq`, `/privacy`, `/terms`.
- Newsletter sign-up with confirmation and unsubscribe.
- Remaining settings: business information, hours, currency display, payment options, notification recipients, policies.

**Tests**

- Integration: publish invalidates the right cache tags; draft content is not public; contact and newsletter rate limits.
- End-to-end: staff edits the hero and reorders sections, and the homepage reflects it; all content pages at all widths.

**Exit criteria:** every piece of customer-facing copy outside product data can be changed from the dashboard.

**Needs from you:** final copy, policies, gallery photographs, testimonials.

---

## Phase 13 — Hardening and launch

**Goal:** proven ready for real customers and real money.

**Scope**

- Full regression of the end-to-end suite across the viewport matrix.
- Accessibility review against WCAG 2.2 AA.
- Performance review on throttled profiles against §15.4; bundle analysis.
- Security review against the risk register (§19.1): content security policy and headers, rate limits, authorisation on every action, dependency audit, secret handling.
- SEO final pass: metadata on every route, structured data validation, sitemap submission.
- Production setup: Vercel project and scheduled jobs, Neon production database and migrations, Atlas production database with indexes, Cloudinary, Resend domain verification, Paystack live keys and webhook address.
- MongoDB nightly export and a rehearsed restore; PostgreSQL backup confirmation.
- Sample data removed; real catalogue and content confirmed.
- Operations guide: daily tasks, handling a payment that needs review, issuing refunds, resolving reconciliation items, restoring from backup.
- One real low-value live payment and refund, end to end.

**Exit criteria:** every test passes; the live payment and refund reconcile; you sign off.

**Needs from you:** domain name; live Paystack keys; Vercel Pro plan; final review.

---

## Risks to the plan

| Risk | Effect | Response |
|---|---|---|
| Real products and photographs arrive late | The storefront is built and judged on sample data | Samples are designed to be replaced through the admin; no code depends on them |
| Paystack test keys unavailable at Phase 8 | Real payment behaviour cannot be verified | Steps A and C proceed; Step B is reported incomplete until keys exist |
| Framework APIs differ from what this plan assumes | Rework in caching or authentication set-up | Phase 2 starts with a documentation check and records differences before any code depends on them |
| Free-tier database limits reached | Slowness or refused connections | Caching keeps load low; upgrade needs no code change (§22.3) |
| The ₦ sign is missing from a chosen typeface | Prices render in a mismatched fallback font | Checked in Phase 2 before the typeface is adopted; Inter is the fallback |
