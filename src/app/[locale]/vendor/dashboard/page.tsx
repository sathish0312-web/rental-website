import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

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

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        orderBy: { renewsAt: "desc" },
        take: 1,
      },
    },
  });
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }

  const [bookings, activeBookings, activeListings] =
    await Promise.all([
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

  const t = await getTranslations("VendorDashboard");
  const subscriptionActive = vendor.subscriptions.length > 0;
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
    <main className="page-shell py-12 sm:py-16">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 text-sm text-[#66736d]">
            {vendor.shopName} · {vendor.area}
          </p>
        </div>
        <Link
          href="/vendor/list/step-1"
          className="focus-ring rounded-full bg-[#111827] px-5 py-3 text-center text-sm font-bold text-white"
        >
          + {t("listItem")}
        </Link>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <article
            key={metric.label}
            className="soft-shadow rounded-2xl border border-[#e5e9e1] bg-white p-5"
          >
            <p className="text-sm font-semibold text-[#718078]">{metric.label}</p>
            <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#111827]">
              {"value" in metric
                ? metric.value
                : formatRupees(metric.amount?.toString() ?? "0")}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-3xl border border-[#e5e9e1] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t("accountStatus")}</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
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
          <p className="mt-5 text-sm leading-6 text-[#66736d]">
            {vendor.kycStatus !== "APPROVED"
              ? t("kycMessage")
              : !subscriptionActive
                ? t("subscriptionMessage")
                : t("approvedMessage")}
          </p>
        </div>

        <div className="rounded-3xl bg-[#111827] p-6 text-white sm:p-8">
          <h2 className="text-xl font-bold">{t("quickLinks")}</h2>
          <div className="mt-5 grid gap-2">
            <DashboardLink href="/vendor/products" label={t("manageProducts")} />
            <DashboardLink href="/vendor/list/step-1" label={t("listItem")} />
            <DashboardLink href="/vendor/subscription" label={t("subscription")} />
            <DashboardLink href="/vendor/bookings" label={t("manageBookings")} />
            <DashboardLink href="/vendor/payouts" label={t("payoutLedger")} />
            <DashboardLink href="/vendor/support" label={t("support")} />
          </div>
        </div>
      </section>

      <p className="mt-6 rounded-2xl border border-[#e5e9e1] bg-[#f7f8f3] p-4 text-sm leading-6 text-[#66736d]">
        {t("payoutFormula")}
      </p>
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
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[#f7f8f3] p-4">
      <span className="text-sm font-semibold text-[#52645a]">{label}</span>
      <span
        className={`rounded-full px-3 py-1 text-xs font-bold ${
          active ? "bg-[#e0efd8] text-[#315140]" : "bg-[#f3eadc] text-[#795a32]"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function DashboardLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="focus-ring rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
    >
      {label} <span aria-hidden="true">→</span>
    </Link>
  );
}
