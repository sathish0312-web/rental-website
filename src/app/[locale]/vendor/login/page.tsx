import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { LoginForm } from "@/components/login-form";
import { Link } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";

export default async function VendorLoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "VENDOR") {
    redirect({ href: "/vendor/dashboard", locale });
    return null;
  }
  const t = await getTranslations("Login");

  return (
    <main className="page-shell grid min-h-[70vh] place-items-center py-14">
      <section className="soft-shadow w-full max-w-lg rounded-[32px] border border-[#e6e9e0] bg-white p-7 sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#77867b]">
          NammaRent TN · Vendor
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          {t("vendorTitle")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#68756d]">
          {t("description")}
        </p>
        <LoginForm accountType="vendor" />
        <p className="mt-6 border-t border-[#edf0eb] pt-5 text-sm text-[#68756d]">
          {t("registerPrompt")}{" "}
          <Link
            href="/vendor/register"
            className="font-bold text-[#315f49] underline-offset-4 hover:underline"
          >
            {t("registerVendor")}
          </Link>
        </p>
      </section>
    </main>
  );
}
