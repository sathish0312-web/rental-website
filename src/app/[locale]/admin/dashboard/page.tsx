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
      href: "/customer/login?callbackUrl=%2Fadmin%2Fdashboard",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  const [funds, subscriptions, commissions, cancelledBookings] =
    await Promise.all([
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
    ]);
  const t = await getTranslations("AdminDashboard");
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
    </main>
  );
}
