import Image from "next/image";
import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { formatRupees } from "@/lib/currency";
import { parseHomepageBanners } from "@/lib/homepage-banners";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";
import { ChennaiCityProjection } from "@/components/chennai-city-projection";

export const dynamic = "force-dynamic";

const categoryColors: Record<string, string> = {
  cars: "from-[#d7e5df] to-[#8eaaa5]",
  bikes: "from-[#d8e3e5] to-[#91acb2]",
  cameras: "from-[#d5e0dc] to-[#8daaa8]",
  marriage: "from-[#f2e3c9] to-[#d6a86f]",
  tools: "from-[#d8e1de] to-[#9aada9]",
  properties: "from-[#dce7dc] to-[#91aba1]",
  mobiles: "from-[#d7e4e6] to-[#90aeb4]",
  electronics: "from-[#d8e2df] to-[#92aaa8]",
  furniture: "from-[#e2e5dc] to-[#aeb7a8]",
  "sports-events": "from-[#efe1c9] to-[#cfad75]",
  "commercial-vehicles": "from-[#d8e3e5] to-[#91acb2]",
  "books-sports-hobbies": "from-[#e2e5dc] to-[#aeb7a8]",
  "services-events": "from-[#efe1c9] to-[#cfad75]",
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
  "commercial-vehicles": "🚚",
  "books-sports-hobbies": "🎸",
  "services-events": "🎤",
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
              ...getVendorKycListingFilter(),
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
            securityDeposit: true,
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
    <main className="customer-page-enter">
      <div
        aria-hidden="true"
        className="sr-only"
        dangerouslySetInnerHTML={{
          __html:
            "<!-- THESIS: Begin rental discovery inside a projected Chennai city atlas, not a generic product grid. OWN-WORLD: Deep coastal blue, sea-glass linework, warm streetlamp gold, and Tamil-compatible sans typography. STORY: See the local rental marketplace, explore available categories, and choose a listing or start a shop. FIRST VIEWPORT: Brand navigation above a full-bleed city projection; headline and both actions sit left, the illustrative skyline and route plane fill the right. FORM: Candidate 7 of the grounded directions; spatial city atlas; slow city-projection drift staging; seed ea9d2ce3. -->",
        }}
      />
      <section className="city-home-hero">
        <div className="city-home-hero__art">
          <ChennaiCityProjection />
        </div>
        <div className="city-home-hero__content">
          <div className="city-home-hero__copy">
            <p className="city-home-hero__eyebrow">{t("eyebrow")}</p>
            <h1
              className="city-home-hero__title"
              aria-label={t("screenReaderTitle")}
            >
              <span aria-hidden="true">
                <span className="city-home-hero__title-lead">{t("title")}</span>
                <span className="city-home-hero__word-window">
                  <span className="city-home-hero__word-track">
                    <span className="city-home-hero__word">{t("heroWordOne")}</span>
                    <span className="city-home-hero__word">{t("heroWordTwo")}</span>
                    <span className="city-home-hero__word">{t("heroWordThree")}</span>
                    <span className="city-home-hero__word">{t("heroWordOne")}</span>
                  </span>
                </span>
              </span>
            </h1>
            <div className="city-home-hero__actions">
              <a
                href="#categories"
                className="focus-ring city-home-hero__primary"
              >
                {t("browseButton")} <span aria-hidden="true">↘</span>
              </a>
              <Link
                href="/vendor/dashboard"
                className="focus-ring city-home-hero__secondary"
              >
                {t("vendorButton")}
              </Link>
            </div>
          </div>
          {marketplaceData && (
            <aside className="city-home-hero__market-summary">
              <p className="city-home-hero__market-summary-title">
                {t("marketSummaryTitle")}
              </p>
              <div className="city-home-hero__market-summary-stats">
                <div>
                  <strong>
                    {String(marketplaceData.categories.length).padStart(2, "0")}
                  </strong>
                  <span>
                    {t("marketCategories", {
                      count: marketplaceData.categories.length,
                    })}
                  </span>
                </div>
                <div>
                  <strong>{String(validDistricts.length).padStart(2, "0")}</strong>
                  <span>{t("marketDistricts")}</span>
                </div>
              </div>
              <p className="city-home-hero__market-summary-caption">
                {t("citySummaryCaption")}
              </p>
            </aside>
          )}
        </div>
        <p className="city-home-hero__caption">
          {districtT("CHENNAI")} · {t("cityProjectionCaption")}
        </p>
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
      <section id="categories" className="page-shell py-12 sm:py-16">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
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
          <div className="category-field customer-stagger grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {marketplaceData.categories.map((category, index) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className="category-field__item focus-ring group"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="category-field__icon">
                    {category.icon || categoryEmojis[category.slug] || "📦"}
                  </span>
                  <span className="category-field__arrow" aria-hidden="true">
                    ↗
                  </span>
                </div>
                <span className="category-field__name">
                  {locale === "ta" ? category.nameTa : category.name}
                </span>
                <span className="category-field__hint">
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

      <section className="featured-rentals py-12 sm:py-16">
        <div className="page-shell grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-start">
          <div className="max-w-md">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {t("featuredTitle")}
            </h2>
            <div className="featured-rentals__trust mt-7 p-6 sm:p-7">
              <div className="mb-4 grid size-11 place-items-center rounded-xl bg-[#f0c77d] text-xl text-[#102b38]">
                ✓
              </div>
              <h3 className="text-lg font-bold">{t("trustTitle")}</h3>
              <p className="mt-2 text-sm leading-6 text-[#d0d5dd]">
                {t("trustDescription")}
              </p>
            </div>
          </div>
          {marketplaceData.products.length ? (
            <div className="customer-stagger grid gap-4 sm:grid-cols-2">
              {marketplaceData.products.map((product) => (
                <article
                  key={product.id}
                  className="rental-listing group overflow-hidden"
                >
                  <Link href={`/product/${product.id}`} className="block">
                    <div
                      className={`rental-listing__image relative grid h-52 place-items-center bg-gradient-to-br ${
                        categoryColors[product.category.slug] ?? "from-[#d2dfdc] to-[#a8c0bb]"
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
                      <span className="absolute left-4 top-4 rounded-full bg-[#f7f5eb]/95 px-3 py-1 text-[11px] font-bold text-[#173544]">
                        ✓ {t("verifiedShop")}
                      </span>
                      <span className="absolute bottom-4 right-4 rounded-full bg-[#102b38] px-3 py-1 text-xs font-semibold text-white">
                        {districtT(product.district)}
                      </span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-[#557078]">
                            {product.brand} · {product.model}
                          </p>
                          <h3 className="mt-1 font-bold leading-snug text-[#142f3b]">
                            {product.title}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#e7eeea] px-2.5 py-1 text-xs text-[#405b62]">
                          {product.area}
                        </span>
                      </div>
                      <div className="mt-5 flex items-end justify-between border-t border-[#dfe7e3] pt-4">
                        <div>
                          <span className="text-xl font-extrabold text-[#142f3b]">
                            {formatRupees(product.dailyRent.toString())}
                          </span>
                          <span className="ml-1 text-xs text-[#526a70]">
                            {t("perDay")}
                          </span>
                          <p className="mt-1 text-xs font-medium text-[#526a70]">
                            {t("depositLabel")}:{" "}
                            {formatRupees(product.securityDeposit.toString())}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#405b62]">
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
