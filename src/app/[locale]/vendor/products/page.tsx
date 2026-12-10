import { getServerSession } from "next-auth";
import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { VendorProducts } from "@/components/vendor-products";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function VendorProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ published?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/vendor/login?callbackUrl=%2Fvendor%2Fproducts",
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
  const products = await prisma.product.findMany({
    where: { vendorId: vendor.id },
    include: { category: { select: { name: true, nameTa: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return (
    <VendorProducts
      products={products.map((product) => ({
        id: product.id,
        title: product.title,
        brand: product.brand,
        model: product.model,
        area: product.area,
        status: product.status,
        availability: product.availability,
        dailyRent: product.dailyRent.toNumber(),
        securityDeposit: product.securityDeposit.toNumber(),
        stock: product.stock,
        categoryName: locale === "ta" ? product.category.nameTa : product.category.name,
      }))}
      published={query?.published === "1"}
    />
  );
}
