import Image from "next/image";
import { cookies } from "next/headers";
import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatRupees } from "@/lib/currency";
import { parseHomepageBanners } from "@/lib/homepage-banners";

export const dynamic = "force-dynamic";

const categoryColors: Record<string, string> = {
  cars: "from-[#f9d782] to-[#f7a55f]",
  bikes: "from-[#dbeafe] to-[#93c5fd]",
  cameras: "from-[#b8d7e9] to-[#769bb8]",
  marriage: "from-[#fef3c7] to-[#f59e0b]",
  tools: "from-[#e2e8f0] to-[#94a3b8]",
  properties: "from-[#dbeafe] to-[#a5b4fc]",
  mobiles: "from-[#e0e7ff] to-[#a5b4fc]",
  electronics: "from-[#c6d1ed] to-[#8697c3]",
  furniture: "from-[#e5e7eb] to-[#b9c1cc]",
  "sports-events": "from-[#fef3c7] to-[#eab308]",
};

const categoryEmojis: Record<string, string> = {
  cars: "🚘",
  bikes: "🏍️",
  cameras: "📷",
  marriage: "🪔",
  tools: "🛠️",
  properties: "🏡",
  mobiles: "📱",
  electronics: "🎛️",
  furniture: "🪑",
  "sports-events": "🏸",
};

export default async function MarketplaceHome({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ q?: string }>;
}) {
  const { locale } = await params;
  const queryParams = await searchParams;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "VENDOR") {
    redirect({ href: "/vendor/dashboard", locale });
  }
  const t = await getTranslations("Home");
  const districtT = await getTranslations("Districts");
  const cookieStore = await cookies();
  const district = cookieStore.get("nammaRentDistrict")?.value;
  const validDistricts = [
    "CHENNAI",
    "MADURAI",
    "COIMBATORE",
    "TIRUCHIRAPPALLI",
    "SALEM",
    "TIRUNELVELI",
    "ERODE",
    "VELLORE",
  ] as const;
  const selectedDistrict = validDistricts.find((value) => value === district);
  const query = queryParams?.q?.trim();
  const marketplaceData = await (async () => {
    try {
      const [categories, products, settings] = await Promise.all([
        prisma.category.findMany({
          where: { isVisible: true },
          orderBy: { sortOrder: "asc" },
        }),
        prisma.product.findMany({
          where: {
            status: "ACTIVE",
            availability: "AVAILABLE",
            category: { isVisible: true },
            ...(selectedDistrict ? { district: selectedDistrict } : {}),
            ...(query
              ? {
                  OR: [
                    { title: { contains: query, mode: "insensitive" } },
                    { brand: { contains: query, mode: "insensitive" } },
                    { model: { contains: query, mode: "insensitive" } },
                    { area: { contains: query, mode: "insensitive" } },
                    {
                      category: {
                        name: { contains: query, mode: "insensitive" },
                      },
                    },
                  ],
                }
              : {}),
            vendor: {
              kycStatus: "APPROVED",
              subscriptions: {
                some: { status: "ACTIVE", renewsAt: { gt: new Date() } },
              },
            },
          },
          select: {
            id: true,
            title: true,
            brand: true,
            model: true,
            dailyRent: true,
            district: true,
            area: true,
            imageUrls: true,
            category: { select: { slug: true, name: true, nameTa: true } },
            vendor: { select: { shopName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.settings.findUnique({
          where: { id: "platform" },
          select: { homepageBanners: true },
        }),
      ]);
      return {
        categories,
        products,
        banners: parseHomepageBanners(settings?.homepageBanners ?? []),
      };
    } catch (error) {
      console.warn("Marketplace home data could not be loaded.", error);
      return null;
    }
  })();

  return (
    <main>
      <section className="border-b border-[#e4e7ec] bg-white">
        <div className="page-shell flex flex-col justify-between gap-5 py-7 sm:flex-row sm:items-center sm:py-9">
          <div className="max-w-3xl">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#667085]">
              <span className="mr-2 inline-block size-2 rounded-full bg-[#ffc928]" />
              {t("eyebrow")}
            </p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-[#111827] sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#475467] sm:text-base">
              {t("description")}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <a
              href="#categories"
              className="focus-ring rounded-xl bg-[#ffc928] px-5 py-3 text-sm font-bold text-[#111827] transition hover:bg-[#f5b400]"
            >
              {t("browseButton")} <span aria-hidden="true">↘</span>
            </a>
            <Link
              href="/vendor/dashboard"
              className="focus-ring rounded-xl border border-[#d0d5dd] bg-white px-5 py-3 text-sm font-semibold text-[#111827] transition hover:bg-[#f2f4f7]"
            >
              {t("vendorButton")}
            </Link>
          </div>
        </div>
      </section>

      {marketplaceData === null ? (
        <section className="page-shell py-12" role="alert">
          <div className="max-w-3xl rounded-3xl border border-[#e7c7b9] bg-[#fff9f5] p-8">
            <h2 className="text-xl font-bold text-[#753f2e]">
              {t("dataUnavailableTitle")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#765f56]">
              {t("dataUnavailableDescription")}
            </p>
          </div>
        </section>
      ) : (
        <>
      {marketplaceData.banners.some((banner) => banner.active) && (
        <section aria-label={t("announcements")} className="page-shell pt-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {marketplaceData.banners
              .filter((banner) => banner.active)
              .map((banner, index) => (
                <article
                  key={`${banner.title}-${index}`}
                  className="rounded-2xl border border-[#f0d471] bg-[#fff9df] px-5 py-4 text-sm font-bold text-[#5b4710]"
                >
                  {locale === "ta" ? banner.titleTa || banner.title : banner.title}
                </article>
              ))}
          </div>
        </section>
      )}
      <section id="categories" className="page-shell py-8 sm:py-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
              {t("categoriesEyebrow")}
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("categoriesTitle")}
            </h2>
          </div>
          <p className="text-sm text-[#66736d]">
            {t("districtLabel")}{" "}
            <span className="font-semibold text-[#111827]">
              {selectedDistrict
                ? districtT(selectedDistrict)
                : t("allDistricts")}
            </span>
          </p>
        </div>
        {marketplaceData.categories.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {marketplaceData.categories.map((category, index) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className="group overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#ffc928] hover:shadow-md sm:p-5"
              >
                <div
                  className={`mb-5 grid aspect-[1.45] place-items-center rounded-xl bg-gradient-to-br ${
                    categoryColors[category.slug] ?? "from-[#dbe2ea] to-[#aeb9c8]"
                  }`}
                >
                  <span className="text-5xl transition group-hover:scale-110">
                    {category.icon || categoryEmojis[category.slug] || "📦"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold sm:text-base">
                    {locale === "ta"
                      ? category.nameTa
                      : category.name}
                  </span>
                  <span className="text-[#667085] transition group-hover:translate-x-1 group-hover:text-[#111827]">
                    →
                  </span>
                </div>
                <span className="mt-1 block text-xs text-[#667085]">
                  {index < 3 ? t("popular") : " "}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#d0d5dd] bg-white p-8 text-center">
            <h3 className="text-lg font-bold text-[#111827]">
              {t("categoriesEmptyTitle")}
            </h3>
            <p className="mt-2 text-sm text-[#667085]">
              {t("categoriesEmptyDescription")}
            </p>
          </div>
        )}
      </section>

      <section className="bg-[#f2f4f7] py-10 sm:py-14">
        <div className="page-shell grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-start">
          <div className="max-w-md">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
              {t("featuredEyebrow")}
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("featuredTitle")}
            </h2>
            <div className="mt-7 rounded-3xl bg-[#111827] p-6 text-white">
              <div className="mb-4 grid size-11 place-items-center rounded-2xl bg-[#ffc928] text-xl text-[#111827]">
                ✓
              </div>
              <h3 className="text-lg font-bold">{t("trustTitle")}</h3>
              <p className="mt-2 text-sm leading-6 text-[#d0d5dd]">
                {t("trustDescription")}
              </p>
            </div>
          </div>
          {marketplaceData.products.length ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {marketplaceData.products.map((product) => (
                <article
                  key={product.id}
                  className="group overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white transition hover:-translate-y-0.5 hover:border-[#ffc928] hover:shadow-md"
                >
                  <Link href={`/product/${product.id}`} className="block">
                    <div
                      className={`relative grid h-44 place-items-center bg-gradient-to-br ${
                        categoryColors[product.category.slug] ??
                        "from-[#dbe2ea] to-[#aeb9c8]"
                      }`}
                    >
                      {product.imageUrls.length ? (
                        <Image
                          src={`/api/products/${product.id}/photos/0`}
                          alt={product.title}
                          fill
                          sizes="(max-width: 640px) 100vw, 40vw"
                          unoptimized
                          className="object-contain"
                        />
                      ) : (
                        <span className="text-7xl">
                          {categoryEmojis[product.category.slug] ?? "📦"}
                        </span>
                      )}
                      <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#111827]">
                        ✓ {t("verifiedShop")}
                      </span>
                      <span className="absolute bottom-4 right-4 rounded-full bg-[#111827] px-3 py-1 text-xs font-semibold text-white">
                        {districtT(product.district)}
                      </span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">
                            {product.brand} · {product.model}
                          </p>
                          <h3 className="mt-1 font-bold leading-snug text-[#111827]">
                            {product.title}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#f2f4f7] px-2.5 py-1 text-xs text-[#475467]">
                          {product.area}
                        </span>
                      </div>
                      <div className="mt-5 flex items-end justify-between border-t border-[#eaecf0] pt-4">
                        <div>
                          <span className="text-xl font-extrabold text-[#111827]">
                            {formatRupees(product.dailyRent.toString())}
                          </span>
                          <span className="ml-1 text-xs text-[#667085]">
                            {t("perDay")}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-[#475467]">
                          {product.vendor.shopName}
                        </span>
                      </div>
                    </div>
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#d0d5dd] bg-white p-8 sm:p-12">
              <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-[#fff4cc] text-2xl">
                🧭
              </div>
              <h3 className="text-xl font-bold">{t("emptyTitle")}</h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#66736d]">
                {t("emptyDescription")}
              </p>
            </div>
          )}
        </div>
      </section>
        </>
      )}
    </main>
  );
}
