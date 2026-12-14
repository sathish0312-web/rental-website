"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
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
  const headerRef = useRef<HTMLElement>(null);
  const [profilePhotoVersion, setProfilePhotoVersion] = useState(0);

  useEffect(() => {
    function updateHeader() {
      headerRef.current?.classList.toggle(
        "site-header--compact",
        window.scrollY > 120,
      );
    }

    function updateProfilePhoto() {
      setProfilePhotoVersion(Date.now());
    }

    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
    window.addEventListener("rentbee:profile-photo-updated", updateProfilePhoto);
    return () => {
      window.removeEventListener("scroll", updateHeader);
      window.removeEventListener("rentbee:profile-photo-updated", updateProfilePhoto);
    };
  }, []);

  return (
    <header ref={headerRef} className="site-header sticky top-0 z-30 text-white">
      <div className="site-header__inner page-shell flex min-h-16 flex-wrap items-center justify-between gap-3 py-2">
        <Link href="/" className="site-header__brand focus-ring flex items-center rounded-full">
          <span className="site-header__brand-mark" aria-hidden="true">R</span>
          <span className="text-xl font-extrabold leading-tight tracking-tight">
            Rent Bee
          </span>
        </Link>

        {!vendorSignedIn && !adminSignedIn && (
          <div className="site-header__search-wrap order-3 w-full md:order-2 md:w-auto md:flex-1 md:px-8">
            <form action="/" className="site-header__search mx-auto flex max-w-xl">
              <label htmlFor="market-search" className="sr-only">
                {t("search")}
              </label>
              <input
                id="market-search"
                name="q"
                placeholder={t("searchPlaceholder")}
                className="site-header__search-input focus-ring min-w-0 flex-1 rounded-l-xl px-4 py-3 text-sm"
              />
              <button
                type="submit"
                className="site-header__search-submit focus-ring"
                aria-label={t("search")}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.4" />
                  <path d="m15.6 15.6 4.1 4.1" />
                </svg>
              </button>
            </form>
          </div>
        )}

        <div className="site-header__actions order-2 flex items-center gap-2 md:order-3">
          {!vendorSignedIn && !adminSignedIn && (
            <div className="site-header__desktop-district-wrap hidden sm:block">
              <DistrictSelector initialDistrict={initialDistrict} />
            </div>
          )}
          <LanguageToggle />
          {(vendorSignedIn || customerSignedIn) && (
            <Link
              href={vendorSignedIn ? "/vendor/profile" : "/customer/profile"}
              aria-label={t("profile")}
              title={t("profile")}
              className="focus-ring flex size-10 items-center justify-center rounded-full hover:bg-white/10"
            >
              <Image
                src={`/api/profile/avatar?updated=${profilePhotoVersion}`}
                alt=""
                width={36}
                height={36}
                unoptimized
                onError={(event) => {
                  event.currentTarget.src = "/profile-placeholder.svg";
                }}
                className="size-9 rounded-full border border-white/40 object-cover"
              />
            </Link>
          )}
          <Link
            href={
              adminSignedIn
                ? "/admin/dashboard"
                : vendorSignedIn
                  ? "/vendor/dashboard"
                  : customerSignedIn
                    ? "/customer/bookings"
                    : "/login"
            }
            className="site-header__account focus-ring rounded-full px-4 py-2 text-sm font-bold"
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
          <div className="site-header__mobile-district-wrap order-4 w-full sm:hidden">
            <DistrictSelector initialDistrict={initialDistrict} />
          </div>
        )}
      </div>
    </header>
  );
}
