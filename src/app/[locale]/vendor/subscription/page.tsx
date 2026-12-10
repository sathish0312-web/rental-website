import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { SubscriptionCheckout } from "@/components/subscription-checkout";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatRupees } from "@/lib/currency";
import { Link } from "@/i18n/navigation";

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
  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }
  const settings = await prisma.settings.findUnique({ where: { id: "platform" } });
  if (!settings) {
    throw new Error("Platform settings are missing. Run the database seed.");
  }
  const subscription = vendor.subscriptions[0];
  const active =
    subscription?.status === "ACTIVE" &&
    Boolean(subscription.renewsAt && subscription.renewsAt > new Date());
  const activeListings = await prisma.product.count({
    where: { vendorId: vendor.id, status: "ACTIVE" },
  });
  const simulatorEnabled =
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR === "true";

  return (
    <main className="page-shell py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/vendor/dashboard"
          className="text-sm font-semibold text-[#315f49] underline-offset-4 hover:underline"
        >
          ← {t("dashboard")}
        </Link>
        <section className="soft-shadow mt-5 overflow-hidden rounded-[32px] border border-[#e5e9e1] bg-white">
          <div className="bg-[#111827] p-7 text-white sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#ffc928]">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#c5d3c8]">
              {t("description")}
            </p>
          </div>
          <div className="p-7 sm:p-10">
            <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#f3f6f0] p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-[#66736d]">{t("fee")}</p>
                <p className="mt-1 text-3xl font-extrabold text-[#111827]">
                  {formatRupees(settings.monthlySubscriptionFee.toString())}
                  <span className="ml-1 text-sm font-medium text-[#748178]">
                    {t("perMonth")}
                  </span>
                </p>
                {active && subscription?.renewsAt && (
                  <p className="mt-2 text-xs text-[#66736d]">
                    {t("renewal")}:{" "}
                    {new Intl.DateTimeFormat(locale === "ta" ? "ta-IN" : "en-IN", {
                      dateStyle: "long",
                    }).format(subscription.renewsAt)}
                  </p>
                )}
              </div>
              <span
                className={`rounded-full px-4 py-2 text-sm font-bold ${
                  active
                    ? "bg-[#dff0d5] text-[#315140]"
                    : "bg-[#f5e8d8] text-[#795a32]"
                }`}
              >
                {active ? t("active") : t("inactive")}
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <StatusCard
                label={t("kycApproved")}
                active={vendor.kycStatus === "APPROVED"}
              />
              <StatusCard
                label={t("activeListings")}
                detail={String(activeListings)}
                active={active}
              />
            </div>

            {!active && (
              <div className="mt-5">
                <SubscriptionCheckout
                  amount={settings.monthlySubscriptionFee.toNumber()}
                  active={active}
                  simulatorEnabled={simulatorEnabled}
                  vendorName={vendor.shopName}
                />
              </div>
            )}
            {(!active || vendor.kycStatus !== "APPROVED") && (
              <p className="mt-5 rounded-xl border border-[#e8ebdf] px-4 py-3 text-sm leading-6 text-[#66736d]">
                {t("listingsBlocked")}
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function StatusCard({
  label,
  detail,
  active,
}: {
  label: string;
  detail?: string;
  active: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#e7ebe4] p-4">
      <span className="text-sm font-semibold text-[#52645a]">{label}</span>
      <span
        className={`rounded-full px-3 py-1 text-xs font-bold ${
          active ? "bg-[#eaf4e5] text-[#315140]" : "bg-[#f3f4f0] text-[#7b887e]"
        }`}
      >
        {detail ?? (active ? "✓" : "—")}
      </span>
    </div>
  );
}
