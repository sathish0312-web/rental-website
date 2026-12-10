import { getTranslations, setRequestLocale } from "next-intl/server";
import { LoginForm } from "@/components/login-form";

export default async function CustomerLoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Login");

  return (
    <main className="page-shell grid min-h-[70vh] place-items-center py-14">
      <section className="soft-shadow w-full max-w-lg rounded-[32px] border border-[#e6e9e0] bg-white p-7 sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#77867b]">
          NammaRent TN
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          {t("customerTitle")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#68756d]">
          {t("description")}
        </p>
        <LoginForm accountType="customer" />
      </section>
    </main>
  );
}
