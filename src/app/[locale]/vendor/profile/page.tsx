import { getServerSession } from "next-auth";
import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { ProfileEditor } from "@/components/profile-editor";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function VendorProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({ href: "/vendor/login?callbackUrl=%2Fvendor%2Fprofile", locale });
    return null;
  }
  if (session.user.role !== "VENDOR") {
    redirect({ href: "/", locale });
    return null;
  }
  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: { user: true },
  });
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }
  return (
    <ProfileEditor
      role="VENDOR"
      profile={{
        name: vendor.user.name,
        email: vendor.user.email ?? "",
        mobile: vendor.user.mobile ?? "",
        district: vendor.district,
        shopName: vendor.shopName,
        area: vendor.area,
        streetAddress: vendor.streetAddress,
      }}
    />
  );
}
