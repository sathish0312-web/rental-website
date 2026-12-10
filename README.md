# NammaRent TN

NammaRent TN is a Tamil Nadu rental marketplace built with Next.js 16 App Router, React 19, TypeScript, Tailwind CSS, Prisma, PostgreSQL, NextAuth, and next-intl.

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

3. Generate Prisma Client, sync the development schema, and add the default
   categories and platform settings needed by the marketplace:

   ```powershell
   npm run db:generate
   npm run db:push
   npm run db:seed:categories
   ```

   This seed is idempotent, creates settings with a 10% commission and ₹100
   monthly subscription fee only when absent, and preserves existing category
   and settings/CMS edits. It does not create demo accounts, products, or
   bookings. `npm run db:seed` is an optional demo seed; do not run it on a
   database where you do not want demo data.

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

In development, the mobile OTP form returns the one-time code on screen. Production OTP delivery is disabled until an SMS provider is configured; the API responds with an explicit configuration error rather than claiming that a message was sent.

## Phase 1 and Phase 2 scope

The current implementation includes:

- Role-aware credentials/development OTP authentication, English/Tamil UI, district-aware marketplace home, Prisma schema, and repeatable demo seed data.
- Admin vendor verification and audit history.
- Vendor registration with private local KYC uploads, last-four-only Aadhaar/PAN storage, and encrypted bank account storage.
- Monthly vendor subscriptions using Razorpay test credentials or a development-only server-side payment simulator. Real subscriptions activate only after a signature-verified Razorpay webhook.
- A persistent six-step listing wizard, private image upload, and server-side publishing checks for approved KYC and an active subscription.
- Vendor dashboard and product management for listing status, availability, daily price, deposit, and stock.
- Vendor pickup/return OTP verification with a five-attempt limit, plus a vendor wallet ledger showing rent, NammaRent commission, vendor-direct rent, delivery, and booking status.

Customer category/product browsing, product details, checkout, and booking history/details render from PostgreSQL. At booking, NammaRent collects only its configured commission on the rent (10% by default); the vendor collects the remaining rent, refundable deposit, and any delivery fee directly from the customer. A vendor can cancel an upcoming paid booking, which queues the NammaRent fee for an administrator to refund manually through the configured payment provider and record with an audit trail. Returning an item completes the booking after vendor OTP verification; NammaRent does not hold or process the deposit. Booking payments are confirmed only by the signed Razorpay webhook or the development-only server-side simulator. Admins can manage categories/banners/platform settings, view marketplace financial metrics and retained legacy payout records, and triage tickets/fraud alerts. Customers and vendors can submit and track support tickets; product conversations are available before booking and block/log phone numbers, WhatsApp links, and UPI IDs. Customer registration stores only the identity document type and last four characters.

## Payments and uploads

- To test the development simulator, set `ENABLE_DEV_PAYMENT_SIMULATOR=true`. It is only enabled when `NODE_ENV` is not production. For bookings, the simulator represents the commission-only amount charged by NammaRent, not the rent balance, delivery, or vendor-managed deposit.
- To test Razorpay, set `ENABLE_DEV_PAYMENT_SIMULATOR=false` and provide Razorpay test-mode `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Configure the Razorpay webhook endpoint at `/api/payments/razorpay/webhook` for `payment.captured`.
- KYC and listing photos are stored beneath the ignored local `/uploads` directory. The local adapter keeps KYC documents private; KYC download access is restricted to administrators. A cloud storage adapter is not configured in this phase.
- The payout encryption key must remain stable for decrypting bank details. Back it up securely and rotate only with a deliberate data re-encryption plan.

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

For production, use Prisma migrations, configure an SMS OTP delivery adapter and private cloud storage, set production secrets, and validate payment webhooks before accepting payments.
