import { getServerSession } from "next-auth";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { decryptBookingOtp } from "@/lib/booking-otp";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CustomerBookingDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: `/customer/login?callbackUrl=${encodeURIComponent(`/customer/booking/${id}`)}`,
      locale,
    });
    return null;
  }
  if (session.user.role !== "CUSTOMER") {
    redirect({ href: "/", locale });
    return null;
  }

  const booking = await prisma.booking.findFirst({
    where: { id, customerId: session.user.id },
    select: {
      id: true,
      vendorId: true,
      startDate: true,
      endDate: true,
      rentalDays: true,
      rentAmount: true,
      depositAmount: true,
      deliveryFee: true,
      commissionAmount: true,
      status: true,
      detailsUnlockedAt: true,
      pickupOtpCiphertext: true,
      returnOtpCiphertext: true,
      product: {
        select: {
          title: true,
          brand: true,
          model: true,
          area: true,
          district: true,
        },
      },
      vendor: { select: { shopName: true } },
      transactions: {
        where: {
          OR: [
            {
              type: "BOOKING_PAYMENT",
              status: { in: ["SUCCEEDED", "REFUNDED"] },
            },
            { type: "BOOKING_REFUND", status: "REFUNDED" },
          ],
        },
        select: { type: true, amount: true, status: true, verifiedAt: true },
      },
    },
  });
  if (!booking) notFound();

  const detailsUnlocked =
    Boolean(booking.detailsUnlockedAt) &&
    booking.status !== "PENDING_PAYMENT" &&
    booking.status !== "CANCELLED";
  const privateVendorDetails = detailsUnlocked
    ? await prisma.vendor.findUniqueOrThrow({
        where: { id: booking.vendorId },
        select: {
          streetAddress: true,
          user: { select: { mobile: true } },
        },
      })
    : null;
  const pickupOtp =
    detailsUnlocked && booking.pickupOtpCiphertext
      ? decryptBookingOtp(booking.pickupOtpCiphertext)
      : null;
  const returnOtp =
    detailsUnlocked && booking.returnOtpCiphertext
      ? decryptBookingOtp(booking.returnOtpCiphertext)
      : null;
  const payment = booking.transactions.find(
    (transaction) => transaction.type === "BOOKING_PAYMENT",
  );
  const refundRecorded = booking.transactions.some(
    (transaction) => transaction.type === "BOOKING_REFUND",
  );
  const t = await getTranslations("CustomerBookingDetail");
  const statusT = await getTranslations("BookingStatuses");
  const districtT = await getTranslations("Districts");
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "long", timeZone: "Asia/Kolkata" },
  );
  const totalPaid =
    payment?.status === "SUCCEEDED" ? payment.amount.toNumber() : 0;
  const progressIndex =
    booking.status === "PENDING_PAYMENT"
      ? 0
      : booking.status === "PAID"
        ? 1
        : booking.status === "PICKED_UP"
          ? 2
          : booking.status === "RETURNED"
            ? 3
            : 4;
  const progressSteps = [
    t("progressPayment"),
    t("progressPickup"),
    t("progressReturn"),
    t("progressComplete"),
  ];

  return (
    <main className="customer-page-enter min-h-[65vh] bg-[#edf2f1] py-8 sm:py-12">
      <div className="page-shell max-w-4xl">
        <Link
          href="/customer/bookings"
          className="customer-back-link text-sm font-semibold"
        >
          ← {t("back")}
        </Link>
        <section className="customer-detail-card mt-5 overflow-hidden rounded-[26px] border border-[#dce6e1] bg-white shadow-sm">
          <div className="bg-[#102b38] p-6 text-white sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#ffc928]">
              {t("eyebrow")}
            </p>
            <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold sm:text-3xl">{booking.product.title}</h1>
                <p className="mt-2 text-sm text-[#d0d5dd]">
                  {booking.vendor.shopName} · {booking.product.area},{" "}
                  {districtT(booking.product.district)}
                </p>
              </div>
              <span className="rounded-full bg-[#ffc928] px-3 py-1.5 text-xs font-bold text-[#111827]">
                {statusT(booking.status)}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {!["CANCELLED", "DISPUTED"].includes(booking.status) && (
              <section className="rounded-2xl border border-[#e2ebe3] bg-[#f7faf6] p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-bold text-[#264b39]">
                  {t("progressTitle")}
                </h2>
                <ol className="customer-booking-timeline">
                  {progressSteps.map((step, index) => {
                    const state =
                      index < progressIndex
                        ? "complete"
                        : index === progressIndex
                          ? "active"
                          : "pending";
                    return (
                      <li
                        key={step}
                        data-state={state}
                        aria-current={state === "active" ? "step" : undefined}
                      >
                        <span className="customer-booking-timeline__dot">
                          {state === "complete" ? "✓" : index + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
            {booking.status === "CANCELLED" && (
              <p className="mb-5 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                {booking.commissionAmount.isZero()
                  ? t("commissionNoFee")
                  : refundRecorded
                    ? t("commissionRefunded")
                    : t("commissionRefundPending")}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <DetailValue
                label={t("pickupDate")}
                value={dateFormatter.format(booking.startDate)}
              />
              <DetailValue
                label={t("returnDate")}
                value={dateFormatter.format(booking.endDate)}
              />
              <DetailValue
                label={t("duration")}
                value={t("dayCount", { count: booking.rentalDays })}
              />
              <DetailValue
                label={t("rentalItem")}
                value={[booking.product.brand, booking.product.model]
                  .filter(Boolean)
                  .join(" · ")}
              />
            </div>

            <section className="mt-7 border-t border-[#eaecf0] pt-6">
              <h2 className="text-lg font-bold text-[#111827]">{t("invoice")}</h2>
              <dl className="mt-3 divide-y divide-[#eaecf0]">
                <InvoiceLine
                  label={t("rent")}
                  amount={booking.rentAmount.toNumber()}
                />
                <InvoiceLine
                  label={t("vendorRentDue")}
                  amount={booking.rentAmount
                    .sub(booking.commissionAmount)
                    .toNumber()}
                  note={t("vendorDirectNote")}
                />
                <InvoiceLine
                  label={t("platformFee")}
                  amount={booking.commissionAmount.toNumber()}
                  note={t("platformFeeNote")}
                />
                <InvoiceLine
                  label={t("deposit")}
                  amount={booking.depositAmount.toNumber()}
                  note={t("depositDirectNote")}
                />
                {booking.deliveryFee.toNumber() > 0 && (
                  <InvoiceLine
                    label={t("delivery")}
                    amount={booking.deliveryFee.toNumber()}
                    note={t("vendorDirectNote")}
                  />
                )}
                <InvoiceLine
                  label={t("totalPaid")}
                  amount={totalPaid}
                  note={
                    payment?.status === "REFUNDED"
                      ? t("commissionRefunded")
                      : undefined
                  }
                  strong
                />
              </dl>
              {!payment && (
                <p className="mt-3 text-sm text-[#667085]">
                  {t("paymentPending")}
                </p>
              )}
            </section>

            <section className="mt-7 border-t border-[#eaecf0] pt-6">
              <h2 className="text-lg font-bold text-[#111827]">{t("pickupDetails")}</h2>
              <p className="mt-1 text-sm text-[#475467]">
                {booking.product.area}, {districtT(booking.product.district)}
              </p>
              {detailsUnlocked && privateVendorDetails ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <DetailValue
                    label={t("fullAddress")}
                    value={privateVendorDetails.streetAddress}
                  />
                  <DetailValue
                    label={t("vendorContact")}
                    value={privateVendorDetails.user.mobile ?? t("contactUnavailable")}
                  />
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-[#f2f4f7] p-4 text-sm leading-6 text-[#475467]">
                  {t("detailsLocked")}
                </p>
              )}
            </section>

            {detailsUnlocked && (
              <section className="mt-7 border-t border-[#eaecf0] pt-6">
                <h2 className="text-lg font-bold text-[#111827]">{t("bookingCodes")}</h2>
                <p className="mt-1 text-sm text-[#667085]">{t("otpInstructions")}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <OtpCard label={t("pickupOtp")} value={pickupOtp ?? t("otpUnavailable")} />
                  <OtpCard label={t("returnOtp")} value={returnOtp ?? t("otpUnavailable")} />
                </div>
              </section>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#eaecf0] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">
        {label}
      </p>
      <p className="mt-1 break-words text-sm font-semibold text-[#111827]">
        {value}
      </p>
    </div>
  );
}

function InvoiceLine({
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
      <dd className={`text-sm ${strong ? "font-extrabold" : "font-semibold"}`}>
        {formatRupees(amount)}
      </dd>
    </div>
  );
}

function OtpCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#fef3c7] p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-[#713f12]">
        {label}
      </p>
      <p className="mt-2 font-mono text-2xl font-extrabold tracking-[0.25em] text-[#111827]">
        {value}
      </p>
    </div>
  );
}
