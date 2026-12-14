import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { LoginForm } from "@/components/login-form";
import { LanguageToggle } from "@/components/language-toggle";
import { authOptions } from "@/lib/auth";

export default async function AdminLoginPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (session?.user?.role === "ADMIN") {
    redirect({ href: "/admin/dashboard", locale });
    return null;
  }

  const t = await getTranslations("AdminAuth");

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#091824] px-5 py-12 text-[#f7f2e8] sm:px-8">
      <div className="absolute right-5 top-5 z-10 sm:right-8 sm:top-8">
        <LanguageToggle />
      </div>
      <div className="mx-auto grid min-h-[calc(100vh-6rem)] max-w-6xl items-center gap-12 lg:grid-cols-[1fr_0.85fr]">
        <section className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9bd1c4]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-4 max-w-lg text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            {t("title")}
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#c8d6d3]">
            {t("description")}
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {[t("featureVendors"), t("featureFinance"), t("featureSafety")].map(
              (feature) => (
                <span
                  key={feature}
                  className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-[#d8e2de]"
                >
                  {feature}
                </span>
              ),
            )}
          </div>
        </section>

        <section className="soft-shadow w-full rounded-[28px] bg-white p-7 text-[#172a35] sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#637b7d]">
            Rent Bee · {t("portalLabel")}
          </p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            {t("formTitle")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#68756d]">
            {t("formDescription")}
          </p>
          <LoginForm accountType="admin" />
        </section>
      </div>
    </main>
  );
}
