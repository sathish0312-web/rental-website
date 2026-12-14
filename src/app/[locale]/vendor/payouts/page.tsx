import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function VendorPayoutsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/vendor/login?callbackUrl=%2Fvendor%2Fpayouts",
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
    select: { id: true },
  });
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }

  const [bookings, payouts] = await Promise.all([
    prisma.booking.findMany({
      where: {
        vendorId: vendor.id,
        status: {
          in: ["PAID", "PICKED_UP", "RETURNED", "COMPLETED", "DISPUTED", "CANCELLED"],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        status: true,
        rentAmount: true,
        commissionAmount: true,
        deliveryFee: true,
        vendorPayoutAmount: true,
        createdAt: true,
        startDate: true,
        endDate: true,
        product: { select: { title: true } },
        transactions: {
          where: {
            type: "BOOKING_PAYMENT",
            status: { in: ["SUCCEEDED", "REFUNDED"] },
          },
          select: { status: true },
          take: 1,
        },
      },
    }),
    prisma.payout.findMany({
      where: {
        vendorId: vendor.id,
        status: { in: ["PENDING", "ELIGIBLE"] },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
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
  const [t, statusT, bookingT] = await Promise.all([
    getTranslations("VendorPayouts"),
    getTranslations("BookingStatuses"),
    getTranslations("VendorBookings"),
  ]);
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeZone: "Asia/Kolkata" },
  );
  const vendorDirectTotal = payouts.reduce((sum, payout) => {
    const deductions = payout.deductions.reduce(
      (deducted, entry) => deducted + entry.amount.toNumber(),
      0,
    );
    return sum + Math.max(0, payout.netAmount.toNumber() - deductions);
  }, 0);

  return (
    <main className="page-shell py-12 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
        {t("eyebrow")}
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-[#66736d]">
        {t("formula")}
      </p>

      <section className="mt-7 grid gap-4 sm:grid-cols-2">
        <SummaryCard label={t("pendingTotal")} amount={vendorDirectTotal} />
        <SummaryCountCard
          label={t("paidTotal")}
          count={payouts.length}
        />
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-bold text-[#111827]">{t("ledgerTitle")}</h2>
        {payouts.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-[#bdcbbf] bg-white p-6 text-sm text-[#66736d]">
            {t("ledgerEmpty")}
          </p>
        ) : (
          <div className="mt-3 grid gap-3">
            {payouts.map((payout) => {
              const deducted = payout.deductions.reduce(
                (sum, entry) => sum + entry.amount.toNumber(),
                0,
              );
              const payable = Math.max(0, payout.netAmount.toNumber() - deducted);
              return (
                <article
                  key={payout.id}
                  className="rounded-2xl border border-[#dce7f0] bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-[#2c3540]">
                        {payout.booking?.product.title ?? t("bookingUnavailable")}
                      </p>
                      {payout.booking && (
                        <p className="mt-1 text-xs text-[#66736d]">
                          {dateFormatter.format(payout.booking.startDate)} –{" "}
                          {dateFormatter.format(payout.booking.endDate)}
                        </p>
                      )}
                    </div>
                    <strong className="text-lg text-[#2c3540]">
                      {formatRupees(payable)}
                    </strong>
                  </div>
                  {deducted > 0 && (
                    <p className="mt-2 text-xs text-[#66736d]">
                      {t("renewalDeducted")}: {formatRupees(deducted)}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {bookings.length === 0 ? (
        <div className="mt-7 rounded-3xl border border-dashed border-[#bdcbbf] bg-white p-10 text-center">
          <p className="text-lg font-bold">{t("emptyTitle")}</p>
          <p className="mt-2 text-sm text-[#66736d]">{t("emptyDescription")}</p>
        </div>
      ) : (
        <div className="mt-7 grid gap-4">
          {bookings.map((booking) => {
            const cancelled = booking.status === "CANCELLED";
            const paymentRefunded =
              booking.transactions[0]?.status === "REFUNDED";
            return (
            <article
              key={booking.id}
              className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-[#111827]">
                    {booking.product.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#66736d]">
                    {dateFormatter.format(booking.startDate)} –{" "}
                    {dateFormatter.format(booking.endDate)}
                  </p>
                </div>
                <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
                  {statusT(booking.status)}
                </span>
              </div>
              <dl className="mt-5 grid gap-3 border-t border-[#edf0eb] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                <PayoutValue label={t("grossRent")} value={booking.rentAmount.toNumber()} />
                <PayoutValue label={t("commission")} value={booking.commissionAmount.toNumber()} />
                <PayoutValue label={t("delivery")} value={booking.deliveryFee.toNumber()} />
                <PayoutValue
                  label={t("net")}
                  value={cancelled ? 0 : booking.vendorPayoutAmount.toNumber()}
                  strong
                />
              </dl>
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#66736d]">
                <span>
                  {t("reference")}:{" "}
                  {cancelled
                    ? paymentRefunded
                      ? bookingT("cancellationRefunded")
                      : bookingT("cancellationRefundPending")
                    : statusT(booking.status)}
                </span>
                <span>
                  {t("paidAt")}: {dateFormatter.format(booking.createdAt)}
                </span>
              </div>
            </article>
            );
          })}
        </div>
      )}
    </main>
  );
}

function SummaryCard({ label, amount }: { label: string; amount: number }) {
  return (
    <article className="soft-shadow rounded-2xl border border-[#e5e9e1] bg-white p-5">
      <p className="text-sm font-semibold text-[#718078]">{label}</p>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#111827]">
        {formatRupees(amount)}
      </p>
    </article>
  );
}

function SummaryCountCard({
  label,
  count,
}: {
  label: string;
  count: number;
}) {
  return (
    <article className="soft-shadow rounded-2xl border border-[#e5e9e1] bg-white p-5">
      <p className="text-sm font-semibold text-[#718078]">{label}</p>
      <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#111827]">
        {count}
      </p>
    </article>
  );
}

function PayoutValue({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: number;
  strong?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold text-[#718078]">{label}</dt>
      <dd
        className={`mt-1 text-sm ${
          strong ? "font-extrabold text-[#111827]" : "font-semibold text-[#344054]"
        }`}
      >
        {formatRupees(value)}
      </dd>
    </div>
  );
}
