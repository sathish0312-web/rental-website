import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VendorBookingList } from "@/components/vendor-booking-list";

export const dynamic = "force-dynamic";

export default async function VendorBookingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/vendor/login?callbackUrl=%2Fvendor%2Fbookings",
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

  const bookings = await prisma.booking.findMany({
    where: {
      vendorId: vendor.id,
      status: { in: ["PAID", "PICKED_UP", "RETURNED", "COMPLETED", "DISPUTED", "CANCELLED"] },
    },
    orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      status: true,
      startDate: true,
      endDate: true,
      rentalDays: true,
      rentAmount: true,
      commissionAmount: true,
      product: { select: { title: true, brand: true, model: true } },
      customer: { select: { name: true } },
      transactions: {
        where: { type: "BOOKING_REFUND", status: "REFUNDED" },
        select: { id: true },
        take: 1,
      },
    },
  });
  const t = await getTranslations("VendorBookings");
  const statuses = await getTranslations("BookingStatuses");
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeZone: "Asia/Kolkata" },
  );

  return (
    <main className="page-shell py-12 sm:py-16">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
        {t("eyebrow")}
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-sm text-[#66736d]">{t("description")}</p>

      {bookings.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[#bdcbbf] bg-white p-10 text-center">
          <p className="text-lg font-bold">{t("emptyTitle")}</p>
          <p className="mt-2 text-sm text-[#66736d]">{t("emptyDescription")}</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4">
          {bookings.map((booking) => (
            <VendorBookingList
              key={booking.id}
              booking={{
                id: booking.id,
                status: booking.status,
                dates: `${dateFormatter.format(booking.startDate)} – ${dateFormatter.format(booking.endDate)}`,
                rentalDays: booking.rentalDays,
                rentAmount: booking.rentAmount.toNumber(),
                commissionAmount: booking.commissionAmount.toNumber(),
                commissionRefunded: booking.transactions.length > 0,
                product: booking.product,
                customer: booking.customer,
              }}
              statusLabel={statuses(booking.status)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
