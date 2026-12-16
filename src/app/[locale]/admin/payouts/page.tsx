import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  AdminPayoutCard,
  AdminBookingFeeRefundCard,
} from "@/components/admin-settlement";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/admin/login?callbackUrl=%2Fadmin%2Fpayouts",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  const [cancelledBookings, payouts] = await Promise.all([
    prisma.booking.findMany({
      where: {
        status: "CANCELLED",
        transactions: {
          some: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
        },
      },
      orderBy: { updatedAt: "asc" },
      take: 200,
      select: {
        id: true,
        startDate: true,
        endDate: true,
        rentAmount: true,
        commissionAmount: true,
        product: { select: { title: true } },
        customer: { select: { name: true } },
        vendor: { select: { shopName: true } },
        transactions: {
          where: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
          select: { id: true, amount: true },
          take: 1,
        },
      },
    }),
    prisma.payout.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        grossRent: true,
        commission: true,
        deliveryAmount: true,
        netAmount: true,
        status: true,
        reference: true,
        paidAt: true,
        createdAt: true,
        vendor: { select: { shopName: true } },
        booking: {
          select: {
            product: { select: { title: true } },
            startDate: true,
            endDate: true,
          },
        },
        deductions: { select: { amount: true } },
      },
    }),
  ]);
  const t = await getTranslations("AdminPayouts");
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeZone: "Asia/Kolkata" },
  );
  const commissionRefunds = cancelledBookings.filter(
    (booking) =>
      booking.commissionAmount.greaterThan(0) &&
      booking.transactions[0]?.amount.equals(booking.commissionAmount),
  );

  return (
    <main className="page-shell py-12 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
        {t("eyebrow")}
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[#66736d]">
        {t("description")}
      </p>
      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
        {t("manualProcessingNotice")}
      </p>

      <section className="mt-9">
        <h2 className="text-xl font-bold text-[#111827]">
          {t("refundSection")}
        </h2>
        <p className="mt-1 text-sm text-[#66736d]">{t("refundDescription")}</p>
        {commissionRefunds.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-7 text-center text-sm text-[#66736d]">
            {t("noRefunds")}
          </div>
        ) : (
          <div className="mt-4 grid gap-4">
            {commissionRefunds.map((booking) => (
              <AdminBookingFeeRefundCard
                key={booking.id}
                booking={{
                  ...booking,
                  startDate: dateFormatter.format(booking.startDate),
                  endDate: dateFormatter.format(booking.endDate),
                  rentAmount: booking.rentAmount.toNumber(),
                  commissionAmount: booking.commissionAmount.toNumber(),
                  paymentConfirmed: booking.transactions.length > 0,
                }}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-[#111827]">
          {t("payoutSection")}
        </h2>
        <p className="mt-1 text-sm text-[#66736d]">{t("payoutDescription")}</p>
        {payouts.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-7 text-center text-sm text-[#66736d]">
            {t("noPayouts")}
          </div>
        ) : (
          <div className="mt-4 grid gap-4">
            {payouts.map((payout) => (
              <AdminPayoutCard
                key={payout.id}
                payout={{
                  ...payout,
                  grossRent: payout.grossRent.toNumber(),
                  commission: payout.commission.toNumber(),
                  deliveryAmount: payout.deliveryAmount.toNumber(),
                  netAmount: Math.max(
                    0,
                    payout.netAmount.toNumber() -
                      payout.deductions.reduce(
                        (sum, deduction) => sum + deduction.amount.toNumber(),
                        0,
                      ),
                  ),
                  deductionsTotal: payout.deductions.reduce(
                    (sum, deduction) => sum + deduction.amount.toNumber(),
                    0,
                  ),
                  createdAt: dateFormatter.format(payout.createdAt),
                  paidAt: payout.paidAt
                    ? dateFormatter.format(payout.paidAt)
                    : null,
                  bookingTitle: payout.booking?.product.title ?? null,
                  bookingDates: payout.booking
                    ? `${dateFormatter.format(payout.booking.startDate)} – ${dateFormatter.format(payout.booking.endDate)}`
                    : null,
                }}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
