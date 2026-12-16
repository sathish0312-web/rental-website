import Image from "next/image";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";

export const dynamic = "force-dynamic";

const districts = [
  "CHENNAI",
  "MADURAI",
  "COIMBATORE",
  "TIRUCHIRAPPALLI",
  "SALEM",
  "TIRUNELVELI",
  "ERODE",
  "VELLORE",
] as const;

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

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const category = await prisma.category.findFirst({
    where: { slug, isVisible: true },
  });
  if (!category) notFound();

  const selectedDistrict = (await cookies()).get("nammaRentDistrict")?.value;
  const district = districts.find((value) => value === selectedDistrict);
  const products = await prisma.product.findMany({
    where: {
      categoryId: category.id,
      status: "ACTIVE",
      availability: "AVAILABLE",
      ...(district ? { district } : {}),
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
      vendor: { select: { shopName: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const activeBoosts = await prisma.listingBoost.findMany({
    where: {
      startsAt: { lte: new Date() },
      endsAt: { gt: new Date() },
      ...(district ? { district } : {}),
    },
    select: { productId: true },
  });
  const boostedProductIds = new Set(activeBoosts.map(({ productId }) => productId));
  products.sort(
    (left, right) =>
      Number(boostedProductIds.has(right.id)) -
      Number(boostedProductIds.has(left.id)),
  );

  const t = await getTranslations("Home");
  const districtT = await getTranslations("Districts");
  const categoryName =
    locale === "ta"
      ? category.nameTa
      : category.name;

  return (
    <main className="customer-category-page customer-page-enter min-h-[65vh] py-8 sm:py-12">
      <div className="page-shell">
        <Link
          href="/#categories"
          className="customer-back-link text-sm font-semibold"
        >
          ← {t("categoriesTitle")}
        </Link>
        <section className="customer-category-hero mt-5 flex flex-wrap items-center gap-5 rounded-[28px] p-6 sm:p-8">
          <span className="customer-category-hero__icon grid size-16 place-items-center rounded-2xl text-4xl">
            {category.icon || categoryEmojis[category.slug] || "📦"}
          </span>
          <div className="min-w-[220px] flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6b8176]">
              {t("categoriesEyebrow")}
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#102b38] sm:text-4xl">
              {categoryName}
            </h1>
            <p className="mt-2 text-sm text-[#526a60]">
              {district ? districtT(district) : t("allDistricts")} ·{" "}
              {t("resultCount", { count: products.length })}
            </p>
          </div>
          <span
            className="customer-category-hero__spark"
            aria-hidden="true"
          >
            ✦
          </span>
        </section>

        {products.length ? (
          <section className="customer-stagger mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.id}
                className="customer-card-lift overflow-hidden rounded-[22px] border border-[#dce6e1] bg-white shadow-sm"
              >
                <Link href={`/product/${product.id}`} className="group block">
                  <div className="customer-product-image relative grid h-56 place-items-center bg-[#e8efeb]">
                    {product.imageUrls.length ? (
                      <Image
                        src={`/api/products/${product.id}/photos/0`}
                        alt={product.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized
                        className="object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <span className="text-7xl">
                        {categoryEmojis[category.slug] || category.icon || "📦"}
                      </span>
                    )}
                  </div>
                  <div className="p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {boostedProductIds.has(product.id) && (
                          <span className="mb-1 inline-flex rounded-full bg-[#ffd43b] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-[#2c3540]">
                            {t("districtSpotlight")}
                          </span>
                        )}
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#71847a]">
                          {product.brand} · {product.model}
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-[#102b38]">
                          {product.title}
                        </h2>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#fef3c7] px-2.5 py-1 text-xs font-bold text-[#713f12]">
                        ✓ {t("verifiedShop")}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-[#667085]">
                      {product.area}, {districtT(product.district)} ·{" "}
                      {product.vendor.shopName}
                    </p>
                    <div className="mt-5 flex items-end justify-between border-t border-[#eaecf0] pt-4">
                      <div>
                        <p className="text-2xl font-extrabold text-[#101828]">
                          {formatRupees(product.dailyRent.toString())}
                          <span className="ml-1 text-xs font-medium text-[#667085]">
                            {t("perDay")}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-[#667085]">
                          {t("depositLabel")}:{" "}
                          {formatRupees(product.securityDeposit.toString())}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              </article>
            ))}
          </section>
        ) : (
          <section className="mt-6 rounded-3xl border border-dashed border-[#d0d5dd] bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-[#101828]">{t("emptyTitle")}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#667085]">
              {t("emptyDescription")}
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
