"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

export function LanguageToggle() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("Navigation");
  const nextLocale = locale === "en" ? "ta" : "en";

  return (
    <button
      type="button"
      className="focus-ring rounded-full border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
      aria-label={t("switchLanguage")}
      onClick={() => router.replace(pathname, { locale: nextLocale })}
    >
      {locale === "en" ? "தமிழ்" : "English"}
    </button>
  );
}
