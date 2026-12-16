import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { SubscriptionCheckout } from "@/components/subscription-checkout";
import { ListingBoostCheckout } from "@/components/listing-boost-checkout";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";
import { Link } from "@/i18n/navigation";
import {
  isDevKycBypassEnabled,
  isVendorKycEligibleForListings,
} from "@/lib/vendor-kyc";
import {
  getVendorLaunchPromoEndDate,
  isVendorLaunchPromoActive,
} from "@/lib/vendor-launch-promo";

export const dynamic = "force-dynamic";

export default async function VendorSubscriptionPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({ href: "/vendor/login", locale });
    return null;
  }
  if (session.user.role !== "VENDOR") {
    redirect({ href: "/", locale });
    return null;
  }

  const t = await getTranslations("VendorSubscription");
  const vendorQuery = prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        orderBy: { renewsAt: "desc" },
        take: 1,
        include: { plan: true },
      },
    },
  });
  let vendor: Awaited<typeof vendorQuery>;
  try {
    vendor = await vendorQuery;
  } catch (error) {
    if (!isPrismaSchemaMismatch(error)) throw error;
    console.error("Vendor subscription schema is not installed.", error);
    return (
      <DatabaseSetupNotice
        title={t("databaseSetupTitle")}
        message={t("databaseSetupError")}
      />
    );
  }
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }

  const promoStartsAt = (
    await prisma.settings.findUnique({
      where: { id: "platform" },
      select: { vendorLaunchPromoStartsAt: true },
    })
  )?.vendorLaunchPromoStartsAt;
  const promoNow = new Date();
  const launchPromoActive = isVendorLaunchPromoActive(
    promoStartsAt,
    promoNow,
  );

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  let plans;
  let activeListings;
  let activeProducts;
  let freeBoostCount;
  try {
    [plans, activeListings, activeProducts, freeBoostCount] = await Promise.all([
      prisma.subscriptionPlan.findMany({
        where: { isActive: true },
        orderBy: { monthlyPrice: "asc" },
      }),
      prisma.product.count({
        where: { vendorId: vendor.id, status: "ACTIVE" },
      }),
      prisma.product.findMany({
        where: { vendorId: vendor.id, status: "ACTIVE" },
        select: { id: true, title: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.listingBoost.count({
        where: {
          vendorId: vendor.id,
          feePaid: 0,
          createdAt: { gte: monthStart },
        },
      }),
    ]);
  } catch (error) {
    if (!isPrismaSchemaMismatch(error)) throw error;
    console.error("Vendor subscription schema is not installed.", error);
    return (
      <DatabaseSetupNotice
        title={t("databaseSetupTitle")}
        message={t("databaseSetupError")}
      />
    );
  }
  if (plans.length === 0) {
    return (
      <DatabaseSetupNotice
        title={t("databaseSetupTitle")}
        message={t("databaseSetupError")}
      />
    );
  }

  const subscription = vendor.subscriptions[0];
  const active = Boolean(subscription);
  const kycEligible = isVendorKycEligibleForListings(vendor.kycStatus);
  const kycBypassActive =
    isDevKycBypassEnabled() &&
    vendor.kycStatus !== "APPROVED" &&
    kycEligible;
  const simulatorEnabled =
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR === "true";
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "long", timeZone: "Asia/Kolkata" },
  );
  const planLimit = subscription?.plan?.maxActiveListings ?? null;

  return (
    <main className="page-shell py-10 sm:py-14">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/vendor/dashboard"
          className="text-sm font-semibold text-[#315f49] underline-offset-4 hover:underline"
        >
          ← {t("dashboard")}
        </Link>
        <header className="mt-5 rounded-[28px] bg-[#2c3540] p-7 text-white sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#ffd43b]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#dce7f0]">
            {kycBypassActive
              ? t("descriptionWithKycBypass")
              : t("description")}
          </p>
        </header>

        <section className="mt-5 grid gap-3 sm:grid-cols-3">
          <AccountCard label={t("currentPlan")} value={subscription?.plan?.name ?? t("noPlan")} />
          <AccountCard
            label={t("expiryDate")}
            value={
              subscription?.renewsAt
                ? dateFormatter.format(subscription.renewsAt)
                : t("notActive")
            }
          />
          <AccountCard
            label={t("activeListings")}
            value={`${activeListings} / ${planLimit ?? "∞"} ${t("listingsUsed")}`}
          />
        </section>

        {launchPromoActive && promoStartsAt && (
          <p
            role="status"
            className="mt-5 rounded-xl border border-[#e4c98f] bg-[#fff8e9] px-4 py-3 text-sm leading-6 text-[#725721]"
          >
            {t("launchPromoNotice", {
              date: dateFormatter.format(
                getVendorLaunchPromoEndDate(promoStartsAt),
              ),
            })}
          </p>
        )}

        <SubscriptionCheckout
          plans={plans.map((plan) => ({
            id: plan.id,
            slug: plan.slug,
            name: plan.name,
            monthlyPrice: plan.monthlyPrice.toNumber(),
            annualPrice: plan.annualPrice.toNumber(),
            maxActiveListings: plan.maxActiveListings,
            commissionPct: plan.commissionPct.toNumber(),
          }))}
          launchPromoActive={launchPromoActive}
          currentPlanId={subscription?.planId ?? null}
          currentBillingCycle={subscription?.billingCycle ?? null}
          autoDeductFromPayout={subscription?.autoDeductFromPayout ?? false}
          vendorName={vendor.shopName}
          simulatorEnabled={simulatorEnabled}
        />

        {kycBypassActive && (
          <p role="status" className="mt-5 rounded-xl border border-[#e4c98f] bg-[#fff8e9] px-4 py-3 text-sm leading-6 text-[#725721]">
            {t("kycBypassNotice")}
          </p>
        )}
        {(!active || !kycEligible) && (
          <p className="mt-5 rounded-xl border border-[#e8ebdf] bg-white px-4 py-3 text-sm leading-6 text-[#66736d]">
            {kycBypassActive
              ? t("subscriptionOnlyBlocked")
              : t("listingsBlocked")}
          </p>
        )}

        {active && activeProducts.length > 0 && (
          <ListingBoostCheckout
            products={activeProducts}
            simulatorEnabled={simulatorEnabled}
            freeSpotlightAvailable={
              subscription?.plan?.slug === "business-plus" &&
              freeBoostCount === 0
            }
          />
        )}
      </div>
    </main>
  );
}

function AccountCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#dce7f0] bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#66736d]">{label}</p>
      <p className="mt-1 text-lg font-bold text-[#2c3540]">{value}</p>
    </div>
  );
}
