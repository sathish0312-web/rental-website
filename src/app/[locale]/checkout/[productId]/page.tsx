import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookingCheckout } from "@/components/booking-checkout";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { calculateBookingQuote } from "@/lib/booking-quote";
import { formatRupees } from "@/lib/currency";
import { parseRentalDateRange } from "@/lib/rental-dates";
import { prisma } from "@/lib/prisma";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";
import {
  getEffectiveVendorCommissionPercent,
  isVendorLaunchPromoActive,
} from "@/lib/vendor-launch-promo";

export const dynamic = "force-dynamic";

type CheckoutSearchParams = {
  startDate?: string | string[];
  endDate?: string | string[];
  delivery?: string | string[];
};

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; productId: string }>;
  searchParams: Promise<CheckoutSearchParams>;
}) {
  const { locale, productId } = await params;
  const query = await searchParams;
  setRequestLocale(locale);

  const startDate = firstValue(query.startDate) ?? "";
  const endDate = firstValue(query.endDate) ?? "";
  const delivery = firstValue(query.delivery) === "1";
  const callbackQuery = new URLSearchParams({
    startDate,
    endDate,
    delivery: delivery ? "1" : "0",
  });
  const callbackUrl = `/checkout/${productId}?${callbackQuery.toString()}`;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: `/customer/login?callbackUrl=${encodeURIComponent(callbackUrl)}`,
      locale,
    });
    return null;
  }
  if (session.user.role !== "CUSTOMER") {
    redirect({ href: "/", locale });
    return null;
  }

  const product = await prisma.product.findFirst({
    where: {
      id: productId,
      status: "ACTIVE",
      availability: "AVAILABLE",
      category: { isVisible: true },
      vendor: {
        ...getVendorKycListingFilter(),
        subscriptions: {
          some: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        },
      },
    },
    select: {
      id: true,
      title: true,
      dailyRent: true,
      securityDeposit: true,
      minRentalDays: true,
      deliveryAvailable: true,
      deliveryFee: true,
      area: true,
      district: true,
      vendor: {
        select: {
          shopName: true,
          subscriptions: {
            where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
            orderBy: { renewsAt: "desc" },
            take: 1,
            select: { plan: { select: { commissionPct: true } } },
          },
        },
      },
    },
  });
  if (!product) notFound();

  const dates = parseRentalDateRange(
    startDate,
    endDate,
    product.minRentalDays,
  );
  if ("error" in dates || (delivery && !product.deliveryAvailable)) {
    redirect({ href: `/product/${product.id}`, locale });
    return null;
  }

  const pendingBooking = await prisma.booking.findFirst({
    where: {
      customerId: session.user.id,
      productId: product.id,
      startDate: dates.startDate,
      endDate: dates.endDate,
      status: "PENDING_PAYMENT",
    },
    select: {
      rentAmount: true,
      depositAmount: true,
      deliveryFee: true,
      commissionAmount: true,
      vendorPayoutAmount: true,
      transactions: {
        where: {
          type: "BOOKING_PAYMENT",
          status: { in: ["CREATED", "PENDING"] },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { amount: true },
      },
    },
  });
  const settings = await prisma.settings.findUnique({ where: { id: "platform" } });
  if (!settings) {
    throw new Error("Platform settings are missing. Run the database seed.");
  }
  const quoteTime = new Date();
  const launchPromoActive = isVendorLaunchPromoActive(
    settings.vendorLaunchPromoStartsAt,
    quoteTime,
  );
  const basicPlan = product.vendor.subscriptions[0]?.plan
    ? null
    : await prisma.subscriptionPlan.findUnique({
        where: { slug: "basic-verified" },
        select: { commissionPct: true },
      });
  const commissionPercent = getEffectiveVendorCommissionPercent({
    startsAt: settings.vendorLaunchPromoStartsAt,
    planCommissionPercent:
      product.vendor.subscriptions[0]?.plan?.commissionPct.toNumber() ??
      basicPlan?.commissionPct.toNumber() ??
      null,
    platformCommissionPercent: settings.commissionPercent.toNumber(),
    now: quoteTime,
  });
  const quote = calculateBookingQuote({
    dailyRent: product.dailyRent,
    securityDeposit: product.securityDeposit,
    deliveryAvailable: product.deliveryAvailable,
    deliveryFee: product.deliveryFee,
    deliverySelected: delivery,
    rentalDays: dates.rentalDays,
    commissionPercent: new Prisma.Decimal(commissionPercent),
  });
  const pendingTransaction = pendingBooking?.transactions[0];
  if (
    pendingBooking &&
    pendingTransaction &&
    pendingTransaction.amount.toNumber() === quote.totalAmount.toNumber() &&
    pendingBooking.rentAmount.toNumber() === quote.rentAmount.toNumber() &&
    pendingBooking.depositAmount.toNumber() === quote.depositAmount.toNumber() &&
    pendingBooking.deliveryFee.toNumber() === quote.deliveryAmount.toNumber() &&
    pendingBooking.commissionAmount.toNumber() === quote.commissionAmount.toNumber() &&
    pendingBooking.vendorPayoutAmount.toNumber() === quote.vendorDirectAmount.toNumber()
  ) {
    quote.totalAmount = pendingTransaction.amount;
  }
  const t = await getTranslations("Checkout");
  const districtT = await getTranslations("Districts");
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeZone: "Asia/Kolkata" },
  );
  const simulatorEnabled =
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR === "true";

  return (
    <main className="customer-page-enter min-h-[65vh] bg-[#edf2f1] py-6 sm:py-10">
      <div className="page-shell">
        <Link
          href={`/product/${product.id}`}
          className="customer-back-link text-sm font-semibold"
        >
          ← {t("backToListing")}
        </Link>
        <ol
          aria-label={t("progressTitle")}
          className="customer-flow-steps mx-auto mt-5 max-w-5xl"
        >
          {[t("stepDates"), t("stepPayment"), t("stepConfirmed")].map(
            (step, index) => {
              const state = index === 0 ? "complete" : index === 1 ? "active" : "pending";
              return (
                <li
                  className="customer-flow-step"
                  data-state={state}
                  aria-current={state === "active" ? "step" : undefined}
                  key={step}
                >
                  <span className="customer-flow-step__number">
                    {state === "complete" ? "✓" : index + 1}
                  </span>
                  {step}
                </li>
              );
            },
          )}
        </ol>
        <div className="customer-stagger mx-auto mt-4 grid max-w-5xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="customer-detail-card rounded-[24px] border border-[#dce6e1] bg-white p-5 shadow-sm sm:p-7">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#667085]">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              {t("title")}
            </h1>
            <div className="rounded-xl bg-[#f2f7f2] p-4">
              <h2 className="font-bold text-[#111827]">{product.title}</h2>
              <p className="mt-1 text-sm text-[#475467]">
                {product.vendor.shopName} · {product.area},{" "}
                {districtT(product.district)}
              </p>
              <p className="mt-2 text-sm text-[#475467]">
                {dateFormatter.format(dates.startDate)} –{" "}
                {dateFormatter.format(dates.endDate)} ·{" "}
                {t("dayCount", { count: dates.rentalDays })}
              </p>
            </div>

            <dl className="mt-5 divide-y divide-[#eaecf0]">
              <CheckoutLine
                label={t("rent", { count: dates.rentalDays })}
                amount={quote.rentAmount.toNumber()}
              />
              <CheckoutLine
                label={t("platformFee")}
                amount={quote.commissionAmount.toNumber()}
                note={
                  launchPromoActive
                    ? t("launchPromoFeeNote")
                    : t("platformFeeNote")
                }
              />
              <CheckoutLine
                label={t("vendorRentDue")}
                amount={quote.rentAmount.sub(quote.commissionAmount).toNumber()}
                note={t("vendorDirectNote")}
              />
              <CheckoutLine
                label={t("deposit")}
                amount={quote.depositAmount.toNumber()}
                note={t("depositDirectNote")}
              />
              {delivery && (
                <CheckoutLine
                  label={t("delivery")}
                  amount={quote.deliveryAmount.toNumber()}
                  note={t("vendorDirectNote")}
                />
              )}
              <CheckoutLine
                label={t("totalCollected")}
                amount={quote.totalAmount.toNumber()}
                note={
                  launchPromoActive
                    ? t("launchPromoTotalCollectedNote")
                    : t("totalCollectedNote")
                }
                strong
              />
            </dl>

            <div className="mt-5 rounded-xl border border-[#dce6e1] bg-[#fbfcfa] p-4">
              <h2 className="font-bold text-[#111827]">{t("vendorSettlement")}</h2>
              <p className="mt-2 text-sm leading-6 text-[#475467]">
                {t("settlementFormula", {
                  rent: formatRupees(quote.rentAmount.toNumber()),
                  commission: formatRupees(quote.commissionAmount.toNumber()),
                  delivery: formatRupees(quote.deliveryAmount.toNumber()),
                  payout: formatRupees(quote.vendorDirectAmount.toNumber()),
                })}
              </p>
              <p className="mt-2 text-xs leading-5 text-[#667085]">
                {t("depositExcluded")}
              </p>
            </div>
            <p className="mt-4 text-xs leading-5 text-[#667085]">
              {launchPromoActive
                ? t("launchPromoCustomerNotice")
                : t("paymentDestination")}
            </p>
          </section>

          <aside className="space-y-4">
            <section className="customer-detail-card rounded-[24px] border border-[#dce6e1] bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold text-[#111827]">
                {launchPromoActive
                  ? t("launchPromoPaymentMethod")
                  : t("paymentMethod")}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#475467]">
                {launchPromoActive
                  ? t("launchPromoCustomerNotice")
                  : t("paymentMethodsDescription")}
              </p>
              <div className="mt-5">
                <BookingCheckout
                  productId={product.id}
                  startDate={startDate}
                  endDate={endDate}
                  delivery={delivery}
                  customerName={session.user.name ?? ""}
                  amount={quote.totalAmount.toNumber()}
                  simulatorEnabled={simulatorEnabled}
                  promoActive={launchPromoActive}
                />
              </div>
            </section>
            <p className="rounded-xl border border-[#dce6e1] bg-white p-4 text-xs leading-5 text-[#66756b]">
              {launchPromoActive
                ? t("launchPromoVerificationNotice")
                : t("verificationNotice")}
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

function CheckoutLine({
  label,
  amount,
  note,
  strong = false,
}: {
  label: string;
  amount: number;
  note?: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <dt
          className={`text-sm ${
            strong ? "font-bold text-[#111827]" : "text-[#475467]"
          }`}
        >
          {label}
        </dt>
        {note && <dd className="mt-0.5 text-xs text-[#667085]">{note}</dd>}
      </div>
      <dd
        className={`shrink-0 text-sm ${
          strong ? "font-extrabold text-[#111827]" : "font-semibold text-[#344054]"
        }`}
      >
        {formatRupees(amount)}
      </dd>
    </div>
  );
}
