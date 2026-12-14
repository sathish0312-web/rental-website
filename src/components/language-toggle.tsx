"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LanguageToggle({
  surface = "dark",
}: {
  surface?: "dark" | "light";
}) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("Navigation");
  const nextLocale = locale === "en" ? "ta" : "en";

  return (
    <button
      type="button"
      className={`focus-ring rounded-full border px-3 py-2 text-sm font-semibold transition ${
        surface === "dark"
          ? "border-white/20 text-white hover:bg-white/10"
          : "border-[#dce5e1] text-[#315140] hover:bg-[#f4f7f4]"
      }`}
      aria-label={t("switchLanguage")}
      onClick={() => router.replace(pathname, { locale: nextLocale })}
    >
      {locale === "en" ? "தமிழ்" : "English"}
    </button>
  );
}
