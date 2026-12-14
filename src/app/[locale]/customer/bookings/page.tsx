import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { decryptBookingOtp } from "@/lib/booking-otp";
import { formatRupees } from "@/lib/currency";
import { getIndiaToday } from "@/lib/rental-dates";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CustomerBookingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({ href: "/customer/login?callbackUrl=/customer/bookings", locale });
    return null;
  }
  if (session.user.role !== "CUSTOMER") {
    redirect({ href: "/", locale });
    return null;
  }

  const [bookings, t, statusT, districtT] = await Promise.all([
    prisma.booking.findMany({
      where: { customerId: session.user.id },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        startDate: true,
        endDate: true,
        rentalDays: true,
        rentAmount: true,
        status: true,
        detailsUnlockedAt: true,
        pickupOtpCiphertext: true,
        product: {
          select: { title: true, area: true, district: true },
        },
        vendor: { select: { shopName: true } },
      },
    }),
    getTranslations("CustomerBookings"),
    getTranslations("BookingStatuses"),
    getTranslations("Districts"),
  ]);
  const today = getIndiaToday();
  const upcoming = bookings.filter(
    (booking) =>
      booking.status === "PENDING_PAYMENT" ||
      (booking.status === "PAID" &&
        booking.startDate.toISOString().slice(0, 10) >= today),
  );
  const active = bookings.filter(
    (booking) =>
      ["PICKED_UP", "RETURNED", "DISPUTED"].includes(booking.status) ||
      (booking.status === "PAID" &&
        booking.startDate.toISOString().slice(0, 10) < today),
  );
  const completed = bookings.filter((booking) =>
    ["COMPLETED", "CANCELLED"].includes(booking.status),
  );
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeZone: "Asia/Kolkata" },
  );
  type BookingRecord = (typeof bookings)[number];

  function renderBooking(booking: BookingRecord) {
    const pickupOtp =
      booking.status === "PAID" &&
      booking.detailsUnlockedAt &&
      booking.pickupOtpCiphertext
        ? decryptBookingOtp(booking.pickupOtpCiphertext)
        : null;

    return (
      <article
        key={booking.id}
        className="customer-card-lift rounded-[22px] border border-[#dce6e1] bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">
              {booking.vendor.shopName}
            </p>
            <h3 className="mt-1 text-lg font-bold text-[#111827]">
              {booking.product.title}
            </h3>
            <p className="mt-1 text-sm text-[#475467]">
              {booking.product.area} · {districtT(booking.product.district)}
            </p>
          </div>
          <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-bold text-[#713f12]">
            {statusT(booking.status)}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#eaecf0] pt-4">
          <p className="text-sm text-[#475467]">
            {dateFormatter.format(booking.startDate)} –{" "}
            {dateFormatter.format(booking.endDate)} ·{" "}
            {t("dayCount", { count: booking.rentalDays })}
          </p>
          <p className="font-bold text-[#111827]">
            {formatRupees(booking.rentAmount.toNumber())}{" "}
            <span className="text-xs font-medium text-[#667085]">
              {t("rentOnly")}
            </span>
          </p>
        </div>
        {pickupOtp && (
          <p className="mt-4 rounded-xl bg-[#f2f4f7] px-4 py-3 text-sm text-[#344054]">
            {t("pickupOtp")}:{" "}
            <strong className="font-mono text-lg tracking-[0.2em]">
              {pickupOtp}
            </strong>
          </p>
        )}
        <Link
          href={`/customer/booking/${booking.id}`}
          className="focus-ring mt-4 inline-flex rounded-lg border border-[#d0d5dd] px-4 py-2 text-sm font-semibold text-[#111827] hover:bg-[#f2f4f7]"
        >
          {t("viewDetails")} →
        </Link>
      </article>
    );
  }

  const sections = [
    { key: "upcoming", title: t("upcoming"), items: upcoming },
    { key: "active", title: t("active"), items: active },
    { key: "completed", title: t("completed"), items: completed },
  ] as const;

  return (
    <main className="customer-page-enter min-h-[65vh] bg-[#edf2f1] py-8 sm:py-12">
      <div className="page-shell">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#648274]">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#102b38] sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#65796c]">
              {t("journeyNote")}
            </p>
          </div>
          <Link
            href="/"
            className="focus-ring rounded-full border border-[#cbd9ce] bg-white px-4 py-2.5 text-sm font-bold text-[#315f49] transition hover:border-[#8eaa96] hover:bg-[#f4f8f2]"
          >
            {t("browseRentals")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <nav
          aria-label={t("title")}
          className="customer-booking-stats mt-6"
        >
          {[
            { id: "upcoming", label: t("upcoming"), count: upcoming.length },
            { id: "active", label: t("active"), count: active.length },
            { id: "completed", label: t("completed"), count: completed.length },
          ].map((item) => (
            <a className="customer-booking-stat" href={`#${item.id}`} key={item.id}>
              <strong>{item.count}</strong>
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
        <div className="mt-7 space-y-8">
          {sections.map((section) => (
            <section id={section.key} key={section.key}>
              <h2 className="mb-3 text-xl font-bold text-[#102b38]">
                {section.title}
              </h2>
              {section.items.length ? (
                <div className="customer-stagger grid gap-4 lg:grid-cols-2">
                  {section.items.map(renderBooking)}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-[#d0d5dd] bg-white p-5 text-sm text-[#667085]">
                  {t("empty")}
                </p>
              )}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
