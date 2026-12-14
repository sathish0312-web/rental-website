import { getServerSession } from "next-auth";
import { setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { ProfileEditor } from "@/components/profile-editor";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({ href: "/customer/login?callbackUrl=%2Fcustomer%2Fprofile", locale });
    return null;
  }
  if (session.user.role !== "CUSTOMER") {
    redirect({ href: "/", locale });
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, email: true, mobile: true, district: true },
  });
  if (!user) {
    redirect({ href: "/customer/login", locale });
    return null;
  }
  return (
    <ProfileEditor
      role="CUSTOMER"
      profile={{
        name: user.name,
        email: user.email ?? "",
        mobile: user.mobile ?? "",
        district: user.district ?? "CHENNAI",
      }}
    />
  );
}
