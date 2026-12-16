# Rent Bee TN

Rent Bee TN is a Tamil Nadu rental marketplace built with Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, Prisma, PostgreSQL, NextAuth, and next-intl.

## Requirements

- Node.js 20.12 or later
- npm
- PostgreSQL 14+ or a Supabase PostgreSQL project

## Local setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env.rentalweb` and set your PostgreSQL URLs and local secrets. The npm
   development, build, and database scripts load this file; it is ignored by
   Git, so do not commit it or share its contents.

   Generate a private NextAuth secret:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Generate separate 32-byte payout and booking OTP encryption keys:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Put the values in `NEXTAUTH_SECRET`, `PAYOUT_ENCRYPTION_KEY`, and
   `BOOKING_OTP_ENCRYPTION_KEY`. Keep both encryption keys stable so existing
   bank details and booking OTPs remain readable. Set
   `SEED_DEMO_PASSWORD` to a unique password with at least 12 characters
   that does not contain the word `replace`.
   Razorpay credentials can remain blank while previewing non-payment pages.
   Never commit `.env.rentalweb` or share production secrets.

   For Supabase, open your project and click **Connect**. Copy the complete
   PostgreSQL **Transaction pooler** URI into `DATABASE_URL` (port `6543`,
   with `?pgbouncer=true`) and the **Direct connection** URI into `DIRECT_URL`
   (port `5432`). If your network cannot reach Supabase over IPv6, use the
   **Session pooler** URI for `DIRECT_URL` instead. A database URI starts with
   `postgresql://`; the Supabase project `https://...supabase.co` URL and API
   keys are not PostgreSQL connection strings. Replace the password
   placeholder with your database password and URL-encode special characters.

   For Vercel deployments, do not upload `.env.rentalweb`. Add the required
   variables from `.env.example` under **Project Settings → Environment
   Variables** for the relevant Preview or Production environment. The build
   script loads `.env.rentalweb` only when that local file exists; otherwise it
   uses variables provided by the deployment platform.

3. Generate Prisma Client, sync the development schema, and add the default
   categories and platform settings needed by the marketplace:

   ```powershell
   npm run db:generate
   npm run db:push
   npm run db:seed:categories
   ```

   This seed is idempotent, creates settings and the three default under-₹500
   vendor plans only when absent, and preserves existing category and CMS edits.
   It does not create demo accounts, products, or bookings. `npm run db:seed`
   is an optional demo seed; do not run it on a database where you do not want
   demo data.

4. Start the development server:

   ```powershell
   npm run dev
   ```

   Open `http://localhost:3000`. The language toggle switches between English and Tamil. District selection persists in browser storage and a cookie, and scopes the marketplace query.

## Demo accounts

Only the optional full demo seed creates these accounts; use the
`SEED_DEMO_PASSWORD` value for each:

- Administrator: `admin@nammarent.test`
- Approved vendors: `chennai@shops.nammarent.test`, `madurai@shops.nammarent.test`, `coimbatore@shops.nammarent.test`
- Pending vendors: `salem@shops.nammarent.test`, `erode@shops.nammarent.test`
- Customer: `customer@nammarent.test`

Administrators use the dedicated `/en/admin/login` page. It accepts only accounts with the `ADMIN` role; customer and vendor credentials cannot sign in to the admin workspace. The admin portal link is not shown on customer or vendor sign-in pages. In production, set `ADMIN_HOST` to the exact admin hostname (without a path) or admin routes return 404. Configure DNS/reverse-proxy routing for that host separately; a hostname check does not allocate a separate IP or replace a network firewall.

The public storefront is the default landing page. Customers and vendors use the shared `/en/login` page, select their account type, and are sent to the storefront or vendor dashboard after signing in. The older customer/vendor login URLs redirect to this shared page. Admin sign-in remains separate.

In development, the mobile OTP form returns the one-time code on screen. Production OTP delivery is disabled until an SMS provider is configured; the API responds with an explicit configuration error rather than claiming that a message was sent.

## Phase 1 and Phase 2 scope

The current implementation includes:

- Role-aware credentials/development OTP authentication, English/Tamil UI, district-aware marketplace home, Prisma schema, and repeatable demo seed data.
- Admin vendor verification and audit history. Each business and identity document must be individually approved before a vendor can be approved.
- Vendor registration with private local KYC uploads, last-four-only Aadhaar/PAN storage, and encrypted bank account storage.
- Basic Verified (₹100), Business Plus (₹249), and Unlimited Pro (₹449) monthly subscriptions, annual checkout, plan-based booking commissions, verified Razorpay webhook activation, and a development-only server-side payment simulator.
- An admin-scheduled 60-day vendor launch offer: 0% Rent Bee booking fee during the campaign, free Business Plus for vendors without an active plan, and preservation of existing paid subscriptions. The offer is disabled until an administrator sets its start date in Admin → CMS.
- Subscription plan configuration in Admin CMS, manual vendor grants/extensions/revocations, active listing limits, one-click plan upgrades, and a ₹99 seven-day District Spotlight add-on (Business Plus includes one free boost per calendar month).
- A persistent six-step listing wizard with up to five private product photos, server-enforced listing caps, subscription-expiry pausing, and renewal reactivation. Local testing can opt into a pending-review KYC bypass; rejected and suspended vendors remain blocked and production always enforces KYC approval.
- Vendor dashboard and product management for listing status, availability, daily price, deposit, and stock.
- Vendor pickup/return OTP verification with a five-attempt limit, plus a vendor wallet ledger showing rent, Rent Bee commission, vendor-direct rent, delivery, and booking status.
- Editable customer and vendor profiles with private profile photo uploads; verified booking checkout also shows an animated confirmation check and optional success chime.

Customer category/product browsing, product details, checkout, and booking history/details render from PostgreSQL. At booking, Rent Bee collects only its configured commission on the rent (10% by default); the vendor collects the remaining rent, refundable deposit, and any delivery fee directly from the customer. A vendor can cancel an upcoming paid booking, which queues the Rent Bee fee for an administrator to refund manually through the configured payment provider and record with an audit trail. Returning an item completes the booking after vendor OTP verification; Rent Bee does not hold or process the deposit. Booking payments are confirmed only by the signed Razorpay webhook or the development-only server-side simulator. Admins can manage categories/banners/platform settings, view marketplace financial metrics and retained legacy payout records, control Systeme.io booking event automations, and triage tickets/fraud alerts. Customers and vendors can submit and track support tickets; product conversations are available before booking and block/log phone numbers, WhatsApp links, and UPI IDs. Customer registration stores only the identity document type and last four characters.

## Payments and uploads

- To test the development simulator, set `ENABLE_DEV_PAYMENT_SIMULATOR=true`. It is only enabled when `NODE_ENV` is not production. For bookings, the simulator represents the commission-only amount charged by Rent Bee, not the rent balance, delivery, or vendor-managed deposit.
- To test listing and booking flows before KYC review, set `ENABLE_DEV_KYC_BYPASS=true` in `.env.rentalweb` and restart the local app. This only bypasses `PENDING` and `UNDER_REVIEW` status in non-production; `REJECTED` and `SUSPENDED` remain blocked, and production always requires approval.
- To test Razorpay, set `ENABLE_DEV_PAYMENT_SIMULATOR=false` and provide Razorpay test-mode `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Configure the Razorpay webhook endpoint at `/api/payments/razorpay/webhook` for `payment.captured`.
- To forward booking leads to a Systeme.io automation, set `SYSTEME_IO_BOOKING_WEBHOOK_URL` to an HTTPS webhook URL from your automation connector (for example, Make, Zapier, or n8n). Rent Bee sends `booking.created` and `booking.paid` JSON events with an `Idempotency-Key`, customer name/email, and relevant booking/product details. Map these fields into Systeme.io in your automation; do not put the URL in client-side code. Admins can enable or disable each event under **Admin → Automations**. Both events default to enabled to preserve existing behavior. Delivery is best-effort with one retry for server/network errors, so the receiver should deduplicate by `eventId`.
- Configure `CRON_SECRET` and schedule an authenticated `POST /api/cron/subscriptions/renew` request at least hourly. It expires due plans, pauses listings, and renews opted-in vendors from their pending payout balances when sufficient funds are available.
- KYC and listing photos are stored beneath the ignored local `/uploads` directory. The local adapter keeps KYC documents private; KYC download access is restricted to administrators. A cloud storage adapter is not configured in this phase.
- The payout encryption key must remain stable for decrypting bank details. Back it up securely and rotate only with a deliberate data re-encryption plan.

### Vendor launch offer

After applying the `20261216110000_vendor_launch_promotion` database migration, an administrator can set the offer start date in **Admin → CMS**. The campaign begins at midnight India Standard Time and runs for 60 days. Leave the date blank to keep it disabled. During the campaign the Rent Bee booking fee is 0%, so customers confirm eligible bookings without a platform payment and arrange rent, deposit, and delivery directly with the vendor. Vendors without an active subscription receive free Business Plus until the campaign ends; vendors with a paid active plan keep it, while the campaign's 0% booking fee applies to all vendors. The subscription renewal cron grants eligible plans when the campaign starts and expires them at the end.

New vendors joining during the fixed campaign receive the remaining campaign period, not a fresh 60 days. Customer accounts remain free; there is no separate customer premium tier.

Vendor-cancellation booking-fee refunds are manually processed: send the refund through Razorpay (or the configured provider) first, then record its reference in the admin settlement page. The application does not issue refunds automatically.

## Useful commands

```powershell
npm run typecheck
npm run lint
npm run build
npm run db:generate
npm run db:push
npm run db:seed
```

### Safe bug-fix workflow

On Windows, run this script from Git Bash. Start with a clean worktree:

```bash
bash scripts/fix.sh checkout-error
```

The script detects the default branch from `origin` (currently `main`), creates
a `fix/<bug-name>` branch, runs typecheck, lint, tests, and a production build,
then waits for you to stage only the intended files. It commits and pushes that
fix branch for review; it never deletes files or merges directly into the
default branch.

For production, use Prisma migrations, configure an SMS OTP delivery adapter and private cloud storage, set production secrets, and validate payment webhooks before accepting payments.

## Launch readiness plan

The Supabase PostgreSQL connection does not automatically make uploads, OTP delivery, or payments production-ready. Treat the following as launch gates:

1. **Production data and secrets — blocker:** Take a database backup, create and review Prisma migrations, and apply them to the production database with the direct connection. Configure production-only secrets and the correct `NEXTAUTH_URL`. Keep `ENABLE_DEV_PAYMENT_SIMULATOR` and `ENABLE_DEV_KYC_BYPASS` disabled. Do not run the optional demo seed against production.
2. **Real customer verification — blocker:** Connect an SMS OTP provider, configure delivery credentials and sender/template requirements, and test expiry, resend limits, and failed delivery in production-like conditions. OTP login is not available in production until a delivery adapter is configured.
3. **Durable private documents — blocker:** Replace local `/uploads` storage with a persistent cloud storage adapter. Keep vendor KYC files private, authorize document access on every request, and verify that product images alone are publicly readable.
4. **Payments and settlement — blocker:** Configure production Razorpay keys and a verified webhook URL, test successful, failed, duplicate, and late webhooks, and verify refunds against provider references. Vendor payout and customer deposit collection remain direct/manual workflows in v1; explain this clearly to both parties.
5. **Admin access and operations — blocker:** Provision the first administrator through a controlled, one-time process (never the demo seed), enable MFA at the identity/provider layer if available, verify role restrictions, and test vendor KYC, subscription, support, fraud, settings, and refund workflows. The admin overview now surfaces live review queues and audit activity.
6. **Policies and customer support — blocker:** Publish reviewed Terms, Privacy, cancellation/refund, rental handover, deposit, and dispute policies; show the support contact and response expectations before taking payments.
7. **Release verification — blocker:** Run the full build and automated tests against a production-like database, test mobile and Tamil layouts, complete customer/vendor/admin end-to-end flows, review logs for sensitive data, and verify backups, monitoring, and an incident contact.

### Visitor analytics and sharing

Vercel Web Analytics is integrated for page-view counting. Connect the repository to Vercel, enable **Project → Analytics → Web Analytics**, and review traffic in that project dashboard. It does not collect local development visits. Update the published Privacy Policy to disclose the analytics provider and applicable data practices before launch.

For friend testing, deploy a separate Vercel preview/staging environment backed by a sanitized database and staging-only payment credentials. Do not expose the local development server or point a public preview at production data. Share the Vercel preview URL only after verifying that environment variables, storage, and payment simulation are safe for testing.

The supplied storefront reference shows broad category browsing and verified rental cards with deposits. The homepage now displays refundable deposits and the default seed includes commercial vehicles, books/sports/hobbies, and event rentals alongside the existing categories. Run `npm run db:seed:categories` after reviewing the additions to make them visible in an existing database; this adds only missing defaults and preserves CMS-edited categories. Verified-shop discovery already exists. Vendor ratings are not stored yet, so do not display fabricated scores; add reviewed post-return customer ratings as a later product phase. Do not enable public transactions until every blocker above has an owner and a passing test.
