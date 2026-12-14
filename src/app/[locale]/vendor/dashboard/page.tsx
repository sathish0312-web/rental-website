import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import {
  isDevKycBypassEnabled,
  isVendorKycEligibleForListings,
} from "@/lib/vendor-kyc";
import { ChennaiCityProjection } from "@/components/chennai-city-projection";

export const dynamic = "force-dynamic";

export default async function VendorDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/vendor/login?callbackUrl=%2Fvendor%2Fdashboard",
      locale,
    });
    return null;
  }
  if (session.user.role !== "VENDOR") {
    redirect({ href: "/", locale });
    return null;
  }

  const t = await getTranslations("VendorDashboard");
  const subscriptionT = await getTranslations("VendorSubscription");
  const vendorQuery = prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        orderBy: { renewsAt: "desc" },
        take: 1,
      },
    },
  });
  let vendor: Awaited<typeof vendorQuery>;
  try {
    vendor = await vendorQuery;
  } catch (error) {
    if (!isPrismaSchemaMismatch(error)) throw error;
    console.error("Vendor dashboard schema is not installed.", error);
    return (
      <DatabaseSetupNotice
        title={subscriptionT("databaseSetupTitle")}
        message={subscriptionT("databaseSetupError")}
      />
    );
  }
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }

  let bookings;
  let activeBookings;
  let activeListings;
  try {
    [bookings, activeBookings, activeListings] = await Promise.all([
      prisma.booking.aggregate({
        where: {
          vendorId: vendor.id,
          status: { in: ["PAID", "PICKED_UP", "RETURNED", "COMPLETED"] },
          transactions: {
            some: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
          },
        },
        _sum: { rentAmount: true, vendorPayoutAmount: true },
      }),
      prisma.booking.count({
        where: {
          vendorId: vendor.id,
          status: { in: ["PAID", "PICKED_UP"] },
          transactions: {
            some: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
          },
        },
      }),
      prisma.product.count({
        where: { vendorId: vendor.id, status: "ACTIVE" },
      }),
    ]);
  } catch (error) {
    if (!isPrismaSchemaMismatch(error)) throw error;
    console.error("Vendor dashboard schema is not installed.", error);
    return (
      <DatabaseSetupNotice
        title={subscriptionT("databaseSetupTitle")}
        message={subscriptionT("databaseSetupError")}
      />
    );
  }

  const districtT = await getTranslations("Districts");
  const subscriptionActive = vendor.subscriptions.length > 0;
  const kycEligible = isVendorKycEligibleForListings(vendor.kycStatus);
  const kycBypassActive =
    isDevKycBypassEnabled() &&
    vendor.kycStatus !== "APPROVED" &&
    kycEligible;
  const metrics = [
    { label: t("grossBookings"), amount: bookings._sum.rentAmount },
    {
      label: t("pendingPayout"),
      amount: bookings._sum.vendorPayoutAmount,
    },
    { label: t("paidOut"), value: String(activeBookings) },
    { label: t("activeListings"), value: String(activeListings) },
  ];

  return (
    <main className="vendor-console page-shell">
      <div
        aria-hidden="true"
        className="sr-only"
        dangerouslySetInnerHTML={{
          __html:
            "<!-- THESIS: Make shop operations feel like steering a live local marketplace, without dressing business data as decoration. OWN-WORLD: Coastal-blue operation panels, clear mineral surfaces, sea-glass city linework, and warm route markers. STORY: See the shop and account state, read real booking/listing metrics, then jump directly to the needed task. FIRST VIEWPORT: A cinematic regional projection anchors the shop identity and listing action; a ruled metrics ledger follows, then account status and workflow links. FORM: Candidate 7 of the grounded directions; spatial city atlas; slow city-projection drift staging; seed ea9d2ce3. -->",
        }}
      />
      <section className="vendor-console__hero">
        <div className="vendor-console__hero-art">
          <ChennaiCityProjection />
        </div>
        <div className="vendor-console__hero-copy">
          <h1 className="vendor-console__hero-title">{t("title")}</h1>
          <p className="vendor-console__shop">
            {vendor.shopName} · {vendor.area} · {districtT(vendor.district)}
          </p>
          <Link
            href="/vendor/list/step-1"
            className="focus-ring vendor-console__hero-action"
          >
            {t("listItem")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      <section className="vendor-console__metrics" aria-label={t("snapshot")}>
        {metrics.map((metric) => (
          <div key={metric.label} className="vendor-console__metric">
            <p className="vendor-console__metric-label">{metric.label}</p>
            <p className="vendor-console__metric-value">
              {"value" in metric
                ? metric.value
                : formatRupees(metric.amount?.toString() ?? "0")}
            </p>
          </div>
        ))}
      </section>

      <section className="vendor-console__sections">
        <div className="vendor-console__panel">
          <h2 className="vendor-console__panel-title">{t("accountStatus")}</h2>
          <div className="vendor-console__status-list">
            <Status
              label={t("kyc")}
              value={t(`kycStatus.${vendor.kycStatus}`)}
              active={vendor.kycStatus === "APPROVED"}
            />
            <Status
              label={t("subscription")}
              value={subscriptionActive ? t("active") : t("inactive")}
              active={subscriptionActive}
            />
          </div>
          <p className="vendor-console__note">
            {!kycEligible
              ? t("kycMessage")
              : !subscriptionActive
                ? t("subscriptionMessage")
                : kycBypassActive
                  ? t("kycBypassApprovedMessage")
                  : t("approvedMessage")}
          </p>
          {kycBypassActive && (
            <p
              role="status"
              className="mt-3 rounded-xl border border-[#e4c98f] bg-[#fff8e9] px-4 py-3 text-sm leading-6 text-[#725721]"
            >
              {t("kycBypassNotice")}
            </p>
          )}
        </div>

        <div className="vendor-console__panel vendor-console__links">
          <div className="vendor-console__workspace-heading">
            <div>
              <p className="vendor-console__workspace-eyebrow">
                {t("workspaceLabel")}
              </p>
              <h2 className="vendor-console__panel-title">
                {t("quickLinks")}
              </h2>
              <p className="vendor-console__links-description">
                {t("quickLinksDescription")}
              </p>
            </div>
            <Link
              href="/vendor/list/step-1"
              className="focus-ring vendor-console__workspace-action"
            >
              <span aria-hidden="true">＋</span>
              {t("listItem")}
            </Link>
          </div>
          <div className="vendor-console__link-list">
            <DashboardLink
              href="/vendor/products"
              icon="inventory"
              label={t("manageProducts")}
              description={t("manageProductsHint")}
            />
            <DashboardLink
              href="/vendor/subscription"
              icon="subscription"
              label={t("subscription")}
              description={t("subscriptionHint")}
            />
            <DashboardLink
              href="/vendor/bookings"
              icon="bookings"
              label={t("manageBookings")}
              description={t("manageBookingsHint")}
            />
            <DashboardLink
              href="/vendor/payouts"
              icon="payouts"
              label={t("payoutLedger")}
              description={t("payoutLedgerHint")}
            />
            <DashboardLink
              href="/vendor/support"
              icon="support"
              label={t("support")}
              description={t("supportHint")}
            />
          </div>
        </div>
      </section>

      <p className="vendor-console__payout">{t("payoutFormula")}</p>
    </main>
  );
}

function Status({
  label,
  value,
  active,
}: {
  label: string;
  value: string;
  active: boolean;
}) {
  return (
    <div className="vendor-console__status">
      <span className="font-semibold">{label}</span>
      <span
        className="vendor-console__status-value"
        data-active={active}
      >
        {value}
      </span>
    </div>
  );
}

function DashboardLink({
  href,
  icon,
  label,
  description,
}: {
  href: string;
  icon: "inventory" | "subscription" | "bookings" | "payouts" | "support";
  label: string;
  description: string;
}) {
  const iconContent = {
    inventory: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
        <path d="M3.5 9.5h17M9 19.5v-10" />
      </>
    ),
    subscription: (
      <>
        <rect x="5" y="3.5" width="14" height="17" rx="2" />
        <path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
      </>
    ),
    bookings: (
      <>
        <rect x="3.5" y="5.5" width="17" height="15" rx="2.5" />
        <path d="M8 3.5v4M16 3.5v4M3.5 10h17" />
      </>
    ),
    payouts: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="2.5" />
        <path d="M7.5 9h9M7.5 13h9M7.5 17h4" />
      </>
    ),
    support: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.7-2.5 2-2.5 4M12 16.5h.01" />
      </>
    ),
  }[icon];

  return (
    <Link
      href={href}
      className="focus-ring vendor-console__link"
    >
      <span className="vendor-console__link-icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {iconContent}
        </svg>
      </span>
      <span className="vendor-console__link-copy">
        <span className="vendor-console__link-label">{label}</span>
        <span className="vendor-console__link-description">{description}</span>
      </span>
      <span className="vendor-console__link-arrow" aria-hidden="true">↗</span>
    </Link>
  );
}
