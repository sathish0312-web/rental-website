"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DistrictSelector } from "./district-selector";
import { LanguageToggle } from "./language-toggle";

export function SiteHeader({
  initialDistrict,
  vendorSignedIn,
  customerSignedIn,
  adminSignedIn,
}: {
  initialDistrict: string;
  vendorSignedIn: boolean;
  customerSignedIn: boolean;
  adminSignedIn: boolean;
}) {
  const t = useTranslations("Navigation");

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#111827] text-white shadow-lg shadow-[#111827]/10">
      <div className="page-shell flex min-h-[76px] flex-wrap items-center justify-between gap-3 py-3">
        <Link href="/" className="focus-ring flex items-center gap-3 rounded-xl">
          <span className="grid size-11 place-items-center rounded-2xl bg-[#ffc928] text-sm font-black text-[#111827]">
            NR
          </span>
          <span>
            <span className="block text-lg font-bold leading-tight">
              NammaRent
            </span>
            <span className="block text-xs font-medium text-[#d0d5dd]">
              Tamil Nadu
            </span>
          </span>
        </Link>

        {!vendorSignedIn && !adminSignedIn && (
          <div className="order-3 w-full md:order-2 md:w-auto md:flex-1 md:px-8">
            <form action="/" className="mx-auto flex max-w-xl">
              <label htmlFor="market-search" className="sr-only">
                {t("search")}
              </label>
              <input
                id="market-search"
                name="q"
                placeholder={t("searchPlaceholder")}
                className="focus-ring min-w-0 flex-1 rounded-l-xl border border-white/20 bg-white px-4 py-3 text-sm text-[#17241f] placeholder:text-[#89938d]"
              />
              <button
                type="submit"
                className="focus-ring rounded-r-xl bg-[#ffc928] px-5 font-bold text-[#111827] transition hover:bg-[#f5b400]"
                aria-label={t("search")}
              >
                ↗
              </button>
            </form>
          </div>
        )}

        <div className="order-2 flex items-center gap-2 md:order-3">
          {!vendorSignedIn && !adminSignedIn && (
            <div className="hidden sm:block">
              <DistrictSelector initialDistrict={initialDistrict} />
            </div>
          )}
          <LanguageToggle />
          <Link
            href={
              adminSignedIn
                ? "/admin/dashboard"
                : vendorSignedIn
                  ? "/vendor/dashboard"
                  : customerSignedIn
                    ? "/customer/bookings"
                    : "/customer/login"
            }
            className="focus-ring rounded-full bg-white px-4 py-2 text-sm font-bold text-[#111827] transition hover:bg-[#ffc928]"
          >
            {adminSignedIn
              ? t("adminDashboard")
              : vendorSignedIn
                ? t("vendorDashboard")
                : customerSignedIn
                  ? t("customerBookings")
                  : t("signIn")}
          </Link>
        </div>
        {!vendorSignedIn && !adminSignedIn && (
          <div className="order-4 w-full sm:hidden">
            <DistrictSelector initialDistrict={initialDistrict} />
          </div>
        )}
      </div>
    </header>
  );
}
