import { getTranslations, setRequestLocale } from "next-intl/server";
import { CustomerRegisterForm } from "@/components/customer-register-form";
import { Link } from "@/i18n/navigation";

export default async function CustomerRegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("CustomerRegister");

  return (
    <main className="page-shell grid min-h-[70vh] place-items-center py-12">
      <section className="soft-shadow w-full max-w-2xl rounded-[32px] border border-[#e6e9e0] bg-white p-6 sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#77867b]">
          NammaRent TN
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          {t("title")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#68756d]">
          {t("description")}
        </p>
        <CustomerRegisterForm />
        <p className="mt-6 text-center text-sm text-[#66736d]">
          {t("alreadyAccount")}{" "}
          <Link
            href="/customer/login"
            className="font-bold text-[#315f49] underline-offset-4 hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      </section>
    </main>
  );
}
