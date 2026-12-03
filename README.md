# Jhoko Cakes

Online shop and back office for Jhoko Cakes: celebration cakes, small chops and exotic drinks, custom cake quotations, customer accounts, and a staff dashboard.

- **Design and decisions:** [ARCHITECTURE.md](ARCHITECTURE.md)
- **Build plan:** [ROADMAP.md](ROADMAP.md)
- **Conventions for anyone changing the code:** [CLAUDE.md](CLAUDE.md)

---

## Run it on your machine

You need Node 22 or newer, pnpm 11, Docker (for PostgreSQL) and MongoDB (a local service, or `docker compose --profile mongo up -d`).

```bash
pnpm install
cp .env.example .env            # then fill in the values (see below)
pnpm db:up                      # PostgreSQL in Docker on port 5433
pnpm db:migrate                 # create the PostgreSQL tables
pnpm mongo:sync                 # create the MongoDB collections and indexes
pnpm seed                       # sample catalogue, delivery set-up, content and demo accounts
pnpm dev:stack                  # the app on http://localhost:3000 and the payment simulator on :4010
```

### Demo accounts (development only)

All use the password `JhokoCakes2026!`. They are never created on a production deployment.

| Email | Role |
|---|---|
| admin@jhokocakes.test | Admin (owner) |
| manager@jhokocakes.test | Manager |
| staff@jhokocakes.test | Staff (kitchen and dispatch) |
| customer@jhokocakes.test | Customer |

### Paying without a Paystack account

Locally, `PAYSTACK_BASE_URL=http://localhost:4010` points the app at a **simulator** that behaves like Paystack: the app creates a payment, you are sent to a payment page, and you choose what happens — pay, decline, underpay, overpay or walk away. Webhooks, verification and refunds all run through the same code as the real thing. No money moves. A production deployment refuses to start while this setting is present.

To test with real Paystack test mode instead, put your `sk_test_…` key in `PAYSTACK_SECRET_KEY` and remove `PAYSTACK_BASE_URL`.

### Emails in development

Without a Resend key, emails are written to `.data/mail/` as HTML files you can open in a browser, and every email is listed in the `email_log` table.

### Images in development

Without Cloudinary keys, uploads are stored in `.data/media/` and served by the app. The sample photographs live in `seed-assets/images/` (credits in [seed-assets/CREDITS.md](seed-assets/CREDITS.md)).

---

## Environment variables

| Name | Required in production | What it is |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes | The public address, e.g. `https://jhokocakes.com` |
| `DATABASE_URL` | yes | PostgreSQL connection (pooled) |
| `DIRECT_DATABASE_URL` | yes | PostgreSQL connection (direct, for migrations) |
| `MONGODB_URI`, `MONGODB_DB` | yes | MongoDB connection and database name |
| `BETTER_AUTH_SECRET` | yes | At least 32 random characters. Changing it signs everyone out and invalidates private links. |
| `BETTER_AUTH_URL` | no | Defaults to `NEXT_PUBLIC_SITE_URL` |
| `PAYSTACK_SECRET_KEY` | yes | `sk_live_…` in production |
| `PAYSTACK_BASE_URL` | **must be absent** | Only for the local simulator |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | yes | Image storage |
| `RESEND_API_KEY`, `EMAIL_FROM` | yes | Email sending, e.g. `Jhoko Cakes <orders@jhokocakes.com>` on a verified domain |
| `STAFF_ALERT_EMAIL` | no | Fallback address for staff alerts until recipients are set in Settings |
| `CRON_SECRET` | yes | At least 16 random characters; Vercel sends it to the scheduled jobs |
| `REQUIRE_STAFF_2FA` | no | Defaults to on in production |

The app checks all of these when it starts and refuses to run with anything missing or unsafe.

---

## Tests

```bash
pnpm test:unit          # pricing, scheduling, coupons, order states, money, dates, webhook signatures
pnpm test:integration   # order creation, payments, refunds, races for the last item / slot / coupon use
pnpm test:e2e           # every page at widths from 250px, accessibility, purchase journeys (needs pnpm dev:stack)
pnpm typecheck
pnpm lint
```

Integration tests use separate databases (`jhoko_test` in PostgreSQL, `jhoko_cakes_test` in MongoDB) and empty them before each file. They never touch development data.

---

## Deploying

1. **Databases.** Create a PostgreSQL database (Neon recommended) and a MongoDB Atlas cluster in regions close to your Vercel region. Run `pnpm db:migrate` and `pnpm mongo:sync` against them once.
2. **Vercel.** Import the repository, set the environment variables above, and deploy. A shop taking payments needs the Pro plan: the free plan is for non-commercial use and runs scheduled jobs at most once a day.
3. **Scheduled jobs** are declared in `vercel.json`: `/api/cron/frequent` every five minutes (re-check pending payments, expire unpaid orders, release held stock, settle refunds, send queued emails) and `/api/cron/daily` (reconciliation, expired quotations, upload clean-up, low-stock digest).
4. **Paystack.** In the Paystack dashboard set the webhook URL to `https://<your domain>/api/webhooks/paystack`.
5. **First admin.** `pnpm admin:create owner@example.com "Owner Name"` prints a one-time password. Sign in, change it, and set up two-step verification.
6. **Replace the samples.** `pnpm seed` on production creates only the catalogue structure, delivery samples and default content (never demo accounts). Replace sample products, zones and pickup location in the dashboard, or remove everything still marked as a sample with `pnpm seed --remove-samples`.
7. **Backups.** The MongoDB Atlas free tier has no backups. Schedule `pnpm mongo:backup` (see ARCHITECTURE §22.3) or move to a paid tier before launch.

---

## Running the shop

### Every day
- **Overview** shows what needs doing: orders to prepare, upcoming deliveries, open quotations, and alerts.
- **Orders** move through *Confirmed → Being prepared → Out for delivery / Ready for pickup → Completed*. The customer is emailed at each step.
- An order with a balance outstanding cannot be released from the kitchen without a manager entering a reason.

### When a payment needs attention
The **Payments** page has a "needs attention" filter.
- **Underpaid** (common with bank transfers): the order is not confirmed. Either *accept as part-payment* and collect the rest (record it when received), or refund it.
- **Overpaid**, **paid twice**, or **paid for an order that had already expired or been cancelled**: the order is handled automatically and the payment is flagged with the amount to refund. Issue the refund from the payment page.

### Refunds
From the payment page: choose the amount and the reason, and confirm with your own password. Online refunds settle within a few minutes to a few days depending on the bank; the order shows when they complete. Money received by hand is refunded by hand: recording the refund is enough.

### Reconciliation
Each night the system compares the day's Paystack transactions with its own records and files any difference under **Payments → Reconciliation**. Most differences fix themselves (a webhook that arrived late); anything left needs a person to look and resolve it with a note.

### Custom orders
Requests arrive under **Custom orders**. Reply in the conversation, then build a quotation on the same page and send it. The customer accepts from their private link and pays the deposit; the request becomes an ordinary order from then on. Editing a sent quotation issues a new version and the old link stops being acceptable.

### Backing up and restoring MongoDB
Catalogue, content and settings live in MongoDB; orders and payments live in PostgreSQL and are never at risk from a MongoDB restore.

- **Back up:** `pnpm mongo:backup [folder]` writes every collection to a dated folder (default `.data/backups/`). Run it nightly from a machine or CI runner and keep the folders somewhere private.
- **Restore:** `node scripts/run.mjs restore-mongo <dated folder>` shows what it would do; add `--yes` to replace the current data. Indexes and validators are re-applied afterwards.

Practise a restore once before launch.
