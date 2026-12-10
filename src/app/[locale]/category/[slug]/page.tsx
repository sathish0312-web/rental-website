import Image from "next/image";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";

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
      securityDeposit: true,
      district: true,
      area: true,
      imageUrls: true,
      vendor: { select: { shopName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const t = await getTranslations("Home");
  const districtT = await getTranslations("Districts");
  const categoryName =
    locale === "ta"
      ? category.nameTa
      : category.name;

  return (
    <main className="min-h-[65vh] bg-[#f3f4f6] py-8 sm:py-12">
      <div className="page-shell">
        <Link
          href="/#categories"
          className="text-sm font-semibold text-[#475467] hover:text-[#111827]"
        >
          ← {t("categoriesTitle")}
        </Link>
        <section className="mt-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-4">
            <span className="grid size-16 place-items-center rounded-2xl bg-[#fff4cc] text-4xl">
              {category.icon || categoryEmojis[category.slug] || "📦"}
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#667085]">
                {t("categoriesEyebrow")}
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#111827]">
                {categoryName}
              </h1>
              <p className="mt-2 text-sm text-[#667085]">
                {district ? districtT(district) : t("allDistricts")} ·{" "}
                {t("resultCount", { count: products.length })}
              </p>
            </div>
          </div>
        </section>

        {products.length ? (
          <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <article
                key={product.id}
                className="overflow-hidden rounded-2xl border border-[#e4e7ec] bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-[#ffc928] hover:shadow-md"
              >
                <Link href={`/product/${product.id}`} className="block">
                  <div className="relative grid h-48 place-items-center bg-[#f2f4f7]">
                    {product.imageUrls.length ? (
                      <Image
                        src={`/api/products/${product.id}/photos/0`}
                        alt={product.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized
                        className="object-contain"
                      />
                    ) : (
                      <span className="text-7xl">
                        {categoryEmojis[category.slug] || category.icon || "📦"}
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#667085]">
                          {product.brand} · {product.model}
                        </p>
                        <h2 className="mt-1 text-lg font-bold text-[#101828]">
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
