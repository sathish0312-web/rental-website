import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminCmsEditor } from "@/components/admin-cms-editor";
import { AdminSubscriptionPlans } from "@/components/admin-subscription-plans";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { parseHomepageBanners } from "@/lib/homepage-banners";
import { prisma } from "@/lib/prisma";
import { formatVendorLaunchPromoStartDate } from "@/lib/vendor-launch-promo";

export const dynamic = "force-dynamic";

export default async function AdminCmsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/admin/login?callbackUrl=%2Fadmin%2Fcms",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  const [categories, settings, plans, subscriptionRevenue] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        nameTa: true,
        description: true,
        icon: true,
        isVisible: true,
        sortOrder: true,
        _count: { select: { products: true } },
      },
    }),
    prisma.settings.findUnique({ where: { id: "platform" } }),
    prisma.subscriptionPlan.findMany({ orderBy: { monthlyPrice: "asc" } }),
    prisma.transaction.aggregate({
      where: { type: "SUBSCRIPTION", status: "SUCCEEDED" },
      _sum: { amount: true },
    }),
  ]);
  const t = await getTranslations("AdminCms");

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
      {!settings && (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {t("defaultsNotice")}
        </p>
      )}
      <AdminCmsEditor
        categories={categories.map((category) => ({
          id: category.id,
          slug: category.slug,
          name: category.name,
          nameTa: category.nameTa,
          description: category.description,
          icon: category.icon,
          isVisible: category.isVisible,
          sortOrder: category.sortOrder,
          productCount: category._count.products,
        }))}
        settings={{
          commissionPercent: settings?.commissionPercent.toNumber() ?? 10,
          monthlySubscriptionFee:
            settings?.monthlySubscriptionFee.toNumber() ?? 100,
          vendorLaunchPromoStartsAt: formatVendorLaunchPromoStartDate(
            settings?.vendorLaunchPromoStartsAt ?? null,
          ),
          homepageBanners: parseHomepageBanners(
            settings?.homepageBanners ?? [],
          ).map((banner) => ({
            title: banner.title,
            titleTa: banner.titleTa ?? banner.title,
            active: banner.active,
          })),
        }}
      />
      <section className="mt-10 rounded-2xl border border-[#dce7f0] bg-white p-5">
        <p className="text-sm font-semibold text-[#66736d]">
          {t("subscriptionRevenue")}
        </p>
        <p className="mt-1 text-3xl font-extrabold text-[#2c3540]">
          ₹{(subscriptionRevenue._sum.amount?.toNumber() ?? 0).toLocaleString("en-IN")}
        </p>
      </section>
      {plans.length === 3 && (
        <AdminSubscriptionPlans
          plans={plans.map((plan) => ({
            id: plan.id,
            name: plan.name,
            monthlyPrice: plan.monthlyPrice.toNumber(),
            annualPrice: plan.annualPrice.toNumber(),
            maxActiveListings: plan.maxActiveListings,
            commissionPct: plan.commissionPct.toNumber(),
          }))}
        />
      )}
    </main>
  );
}
