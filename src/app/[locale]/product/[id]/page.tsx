import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ProductBookingPanel } from "@/components/product-booking-panel";
import { ProductGallery } from "@/components/product-gallery";
import { PreBookingChat } from "@/components/pre-booking-chat";
import { getCategorySpecificationFields } from "@/lib/category-specifications";
import { formatRupees } from "@/lib/currency";
import { prisma } from "@/lib/prisma";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";
import { getIndiaToday } from "@/lib/rental-dates";

export const dynamic = "force-dynamic";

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

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const product = await prisma.product.findFirst({
    where: {
      id,
      status: "ACTIVE",
      availability: "AVAILABLE",
      category: { isVisible: true },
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
      modelYear: true,
      description: true,
      condition: true,
      specs: true,
      accessories: true,
      dailyRent: true,
      securityDeposit: true,
      minRentalDays: true,
      deliveryAvailable: true,
      deliveryFee: true,
      imageUrls: true,
      district: true,
      area: true,
      category: {
        select: { slug: true, name: true, nameTa: true, icon: true },
      },
      vendor: { select: { shopName: true } },
    },
  });
  if (!product) notFound();

  const t = await getTranslations("ProductDetails");
  const homeT = await getTranslations("Home");
  const districtT = await getTranslations("Districts");
  const conditionT = await getTranslations("ProductConditions");
  const attributesT = await getTranslations("CategoryAttributes");
  const categoryAttributeLabels = new Map(
    getCategorySpecificationFields(product.category.slug).map((field) => [
      field.key,
      attributesT(field.key),
    ]),
  );
  const categoryName =
    locale === "ta"
      ? product.category.nameTa
      : product.category.name;
  const condition = conditionT(product.condition);
  const specs =
    product.specs &&
    typeof product.specs === "object" &&
    !Array.isArray(product.specs)
      ? Object.entries(product.specs).map(([key, value]) => ({
          key,
          label: categoryAttributeLabels.get(key) ?? key,
          value:
            typeof value === "boolean"
              ? attributesT(value ? "yes" : "no")
              : typeof value === "string" || typeof value === "number"
                ? key === "extraLensDailyRent"
                  ? `${formatRupees(String(value))} ${t("perDay")}`
                  : String(value)
                : "",
        }))
      : [];
  const photos = product.imageUrls
    .slice(0, 5)
    .map((_, index) => `/api/products/${product.id}/photos/${index}`);
  const today = getIndiaToday();
  const placeholderIcon =
    product.category.icon || categoryEmojis[product.category.slug] || "📦";

  return (
    <main className="customer-page-enter min-h-[65vh] bg-[#edf2f1] py-6 sm:py-10">
      <div className="page-shell">
        <Link
          href={`/category/${product.category.slug}`}
          className="customer-back-link text-sm font-semibold"
        >
          ← {categoryName}
        </Link>

        <div className="customer-stagger mt-5 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <section className="customer-detail-card min-w-0 rounded-[26px] border border-[#dce6e1] bg-white p-4 shadow-sm sm:p-6">
            <ProductGallery
              images={photos}
              title={product.title}
              placeholderIcon={placeholderIcon}
            />
            <div className="mt-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#667085]">
                {categoryName}
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                {product.title}
              </h1>
              <p className="mt-2 text-sm text-[#475467]">
                {[product.brand, product.model, product.modelYear]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#fef3c7] px-3 py-1 text-xs font-bold text-[#713f12]">
                  {condition}
                </span>
                <span className="rounded-full bg-[#f2f4f7] px-3 py-1 text-xs font-semibold text-[#475467]">
                  {districtT(product.district)}
                </span>
              </div>
            </div>

            <div className="mt-6 grid gap-4 border-t border-[#eaecf0] pt-5 sm:grid-cols-2">
              <div>
                <h2 className="font-bold text-[#111827]">{t("location")}</h2>
                <p className="mt-1 text-sm text-[#475467]">
                  {product.area}, {districtT(product.district)}
                </p>
                <p className="mt-1 text-xs text-[#667085]">
                  {t("addressAfterPayment")}
                </p>
              </div>
              <div>
                <h2 className="font-bold text-[#111827]">{t("rentalShop")}</h2>
                <p className="mt-1 text-sm text-[#475467]">
                  {product.vendor.shopName}
                </p>
                <p className="mt-1 text-xs text-[#667085]">
                  {t("phoneAfterPayment")}
                </p>
              </div>
            </div>

            {product.description && (
              <div className="mt-6 border-t border-[#eaecf0] pt-5">
                <h2 className="font-bold text-[#111827]">{t("description")}</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#475467]">
                  {product.description}
                </p>
              </div>
            )}

            {specs.length > 0 && (
              <div className="mt-6 border-t border-[#eaecf0] pt-5">
                <h2 className="font-bold text-[#111827]">{t("specifications")}</h2>
                <dl className="mt-3 divide-y divide-[#eaecf0]">
                  {specs.map((spec) => (
                    <div
                      key={spec.key}
                      className="flex justify-between gap-4 py-2.5 text-sm"
                    >
                      <dt className="text-[#667085]">{spec.label}</dt>
                      <dd className="text-right font-medium text-[#344054]">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {product.accessories.length > 0 && (
              <div className="mt-6 border-t border-[#eaecf0] pt-5">
                <h2 className="font-bold text-[#111827]">{t("accessories")}</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {product.accessories.map((accessory) => (
                    <li
                      key={accessory}
                      className="rounded-full bg-[#f2f4f7] px-3 py-1.5 text-xs font-medium text-[#475467]"
                    >
                      {accessory}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <aside className="customer-product-aside space-y-4">
            <ProductBookingPanel
              productId={product.id}
              today={today}
              dailyRent={product.dailyRent.toNumber()}
              securityDeposit={product.securityDeposit.toNumber()}
              minRentalDays={product.minRentalDays}
              deliveryAvailable={product.deliveryAvailable}
              deliveryFee={product.deliveryFee.toNumber()}
            />
            <section className="customer-detail-card rounded-[22px] border border-[#dce6e1] bg-white p-5">
              <h2 className="font-bold text-[#111827]">{t("verifiedTitle")}</h2>
              <p className="mt-2 text-sm leading-6 text-[#475467]">
                {t("verifiedDescription")}
              </p>
              <p className="mt-3 text-xs text-[#667085]">
                {homeT("trustDescription")}
              </p>
            </section>
          </aside>
        </div>
        <PreBookingChat productId={product.id} />
      </div>
    </main>
  );
}
