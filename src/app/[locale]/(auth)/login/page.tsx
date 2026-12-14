import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { LoginForm } from "@/components/login-form";
import { CustomerAuthLayout } from "@/components/customer-auth-layout";
import { authOptions } from "@/lib/auth";

export default async function MarketplaceLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ accountType?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  setRequestLocale(locale);

  const session = await getServerSession(authOptions);
  if (session?.user?.role === "ADMIN") {
    redirect({ href: "/admin/dashboard", locale });
    return null;
  }

  const [t, experience] = await Promise.all([
    getTranslations("Login"),
    getTranslations("CustomerExperience"),
  ]);
  const initialAccountType =
    query.accountType === "vendor" ? "vendor" : "customer";

  return (
    <CustomerAuthLayout
      eyebrow={experience("eyebrow")}
      storyTitle={experience("storyTitle")}
      storyDescription={experience("storyDescription")}
      highlights={[
        {
          title: experience("verifiedTitle"),
          description: experience("verifiedDescription"),
        },
        {
          title: experience("clearPricingTitle"),
          description: experience("clearPricingDescription"),
        },
        {
          title: experience("flexibleDatesTitle"),
          description: experience("flexibleDatesDescription"),
        },
      ]}
      journeyTitle={experience("journeyTitle")}
      steps={[
        experience("stepBrowse"),
        experience("stepPlan"),
        experience("stepBook"),
      ]}
      visualLabel={experience("visualLabel")}
    >
      <div className="customer-auth__form-heading">
        <p className="customer-auth__form-eyebrow">
          {initialAccountType === "vendor"
            ? t("vendorAccount")
            : t("customerAccount")}
        </p>
        <h2 className="customer-auth__form-title">
          {t("marketplaceTitle")}
        </h2>
        <p className="customer-auth__form-description">{t("description")}</p>
      </div>
      <LoginForm
        accountType="marketplace"
        initialAccountType={initialAccountType}
        lockedAccountType={
          query.accountType === "customer" || query.accountType === "vendor"
            ? query.accountType
            : undefined
        }
      />
    </CustomerAuthLayout>
  );
}
