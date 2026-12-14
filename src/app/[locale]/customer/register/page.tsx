import { getTranslations, setRequestLocale } from "next-intl/server";
import { CustomerRegisterForm } from "@/components/customer-register-form";
import { CustomerAuthLayout } from "@/components/customer-auth-layout";
import { Link } from "@/i18n/navigation";

export default async function CustomerRegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, experience] = await Promise.all([
    getTranslations("CustomerRegister"),
    getTranslations("CustomerExperience"),
  ]);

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
        <p className="customer-auth__form-eyebrow">{t("identityType")}</p>
        <h2 className="customer-auth__form-title">{t("title")}</h2>
        <p className="customer-auth__form-description">{t("description")}</p>
      </div>
      <CustomerRegisterForm />
      <p className="customer-auth__switch">
        {t("alreadyAccount")}{" "}
        <Link href="/login?accountType=customer">{t("signIn")}</Link>
      </p>
    </CustomerAuthLayout>
  );
}
