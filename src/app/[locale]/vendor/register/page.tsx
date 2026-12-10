import { getTranslations, setRequestLocale } from "next-intl/server";
import { VendorRegistrationForm } from "@/components/vendor-registration-form";

export default async function VendorRegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("VendorRegistration");

  return (
    <main className="page-shell py-12 sm:py-16">
      <section className="soft-shadow mx-auto max-w-4xl rounded-[32px] border border-[#e5e9e1] bg-white p-6 sm:p-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#66736d]">
          {t("description")}
        </p>
        <VendorRegistrationForm />
      </section>
    </main>
  );
}
