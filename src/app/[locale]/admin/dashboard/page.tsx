import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/admin/login?callbackUrl=%2Fadmin%2Fdashboard",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  const [
    funds,
    subscriptions,
    commissions,
    cancelledBookings,
    pendingVendors,
    openTickets,
    openFraudAlerts,
    recentActivity,
  ] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          type: { in: ["BOOKING_PAYMENT", "SUBSCRIPTION"] },
          status: "SUCCEEDED",
        },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: { type: "SUBSCRIPTION", status: "SUCCEEDED" },
        _sum: { amount: true },
      }),
      prisma.booking.aggregate({
        where: {
          status: { in: ["PAID", "PICKED_UP", "RETURNED", "COMPLETED", "DISPUTED"] },
          transactions: {
            some: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
          },
        },
        _sum: { commissionAmount: true },
      }),
      prisma.booking.findMany({
        where: {
          status: "CANCELLED",
          transactions: {
            some: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
          },
        },
        select: {
          commissionAmount: true,
          transactions: {
            where: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
            select: { amount: true },
            take: 1,
          },
        },
      }),
      prisma.vendor.count({
        where: { kycStatus: { in: ["PENDING", "UNDER_REVIEW"] } },
      }),
      prisma.supportTicket.count({
        where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      }),
      prisma.fraudAlert.count({ where: { status: "OPEN" } }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          action: true,
          createdAt: true,
          admin: { select: { name: true } },
        },
      }),
  ]);
  const t = await getTranslations("AdminDashboard");
  const activityLabels: Record<string, string> = {
    VENDOR_APPROVE: t("activityVendorApproved"),
    VENDOR_REJECT: t("activityVendorRejected"),
    VENDOR_SUSPEND: t("activityVendorSuspended"),
    VENDOR_RESTORE: t("activityVendorRestored"),
    PLATFORM_SETTINGS_UPDATED: t("activityPlatformSettings"),
    SUBSCRIPTION_COMPED: t("activitySubscriptionComped"),
    CATEGORY_CREATED: t("activityCategoryCreated"),
    CATEGORY_UPDATED: t("activityCategoryUpdated"),
    BOOKING_COMMISSION_REFUNDED: t("activityCommissionRefunded"),
    SUPPORT_TICKET_UPDATED: t("activitySupportUpdated"),
    FRAUD_ALERT_REVIEWED: t("activityFraudAlert"),
    FRAUD_ALERT_DISMISSED: t("activityFraudAlert"),
    VENDOR_PAYOUT_MARKED_PAID: t("activityPayout"),
  };
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" },
  );
  const metrics = [
    {
      label: t("fundsReceived"),
      amount: funds._sum.amount?.toNumber() ?? 0,
      description: t("fundsDescription"),
    },
    {
      label: t("commissionEarned"),
      amount: commissions._sum.commissionAmount?.toNumber() ?? 0,
      description: t("commissionDescription"),
    },
    {
      label: t("subscriptionRevenue"),
      amount: subscriptions._sum.amount?.toNumber() ?? 0,
      description: t("subscriptionDescription"),
    },
    {
      label: t("pendingRefunds"),
      amount: cancelledBookings.reduce((total, booking) => {
        const payment = booking.transactions[0];
        return payment?.amount.equals(booking.commissionAmount)
          ? total + booking.commissionAmount.toNumber()
          : total;
      }, 0),
      description: t("refundDescription"),
    },
  ];
  const links = [
    { href: "/admin/vendors", label: t("vendors") },
    { href: "/admin/payouts", label: t("settlements") },
    { href: "/admin/cms", label: t("cms") },
    { href: "/admin/support", label: t("support") },
  ];

  return (
    <main className="page-shell py-12 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
        {t("eyebrow")}
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-[#66736d]">{t("description")}</p>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <article
            key={metric.label}
            className="soft-shadow rounded-2xl border border-[#e5e9e1] bg-white p-5"
          >
            <p className="text-sm font-semibold text-[#718078]">{metric.label}</p>
            <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#111827]">
              {formatRupees(metric.amount)}
            </p>
            <p className="mt-2 text-xs leading-5 text-[#7b887e]">
              {metric.description}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-3xl border border-[#e5e9e1] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold text-[#111827]">{t("quickLinks")}</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="focus-ring rounded-xl bg-[#111827] px-4 py-4 text-sm font-bold text-white transition hover:bg-[#263349]"
            >
              {link.label} <span aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <div>
          <h2 className="text-xl font-bold text-[#111827]">
            {t("attentionTitle")}
          </h2>
          <p className="mt-1 text-sm text-[#66736d]">
            {t("attentionDescription")}
          </p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            {
              href: "/admin/vendors?status=PENDING",
              label: t("pendingVendors"),
              count: pendingVendors,
            },
            {
              href: "/admin/support",
              label: t("openSupport"),
              count: openTickets,
            },
            {
              href: "/admin/support",
              label: t("openFraudAlerts"),
              count: openFraudAlerts,
            },
          ].map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="focus-ring flex min-h-24 items-center justify-between gap-4 rounded-2xl border border-[#e5e9e1] bg-white p-5 transition hover:border-[#9bb7aa] hover:bg-[#fbfcfa]"
            >
              <span className="max-w-40 text-sm font-semibold text-[#52645a]">
                {item.label}
              </span>
              <span className="text-3xl font-extrabold tabular-nums text-[#102b38]">
                {item.count}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-[#e5e9e1] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111827]">
              {t("activityTitle")}
            </h2>
            <p className="mt-1 text-sm text-[#66736d]">
              {t("activityDescription")}
            </p>
          </div>
          <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
            {t("latestActivity")}
          </span>
        </div>
        {recentActivity.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-[#dce3db] p-5 text-sm text-[#66736d]">
            {t("noActivity")}
          </p>
        ) : (
          <ol className="mt-5 divide-y divide-[#edf0eb]">
            {recentActivity.map((activity) => (
              <li
                key={activity.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#263b42]">
                    {activityLabels[activity.action] ?? t("activityOther")}
                  </p>
                  <p className="mt-0.5 text-xs text-[#718078]">
                    {t("performedBy", { name: activity.admin.name })}
                  </p>
                </div>
                <time
                  dateTime={activity.createdAt.toISOString()}
                  className="text-xs tabular-nums text-[#718078]"
                >
                  {dateFormatter.format(activity.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
