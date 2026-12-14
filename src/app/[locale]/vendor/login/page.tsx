import { redirect } from "@/i18n/navigation";

export default async function VendorLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const redirectParams = new URLSearchParams({ accountType: "vendor" });
  if (query.callbackUrl) redirectParams.set("callbackUrl", query.callbackUrl);
  redirect({ href: `/login?${redirectParams.toString()}`, locale });
}
