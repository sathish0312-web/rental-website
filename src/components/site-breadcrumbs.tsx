"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

type CategoryLink = {
  slug: string;
  name: string;
  nameTa: string;
};

type Crumb = {
  label: string;
  href?: string;
};

export function SiteBreadcrumbs({
  categories,
}: {
  categories: CategoryLink[];
}) {
  const pathname = usePathname();
  const locale = useLocale();
  const t = useTranslations("Breadcrumbs");
  const wizardT = useTranslations("ListingWizard");
  const parts = pathname.split("/").filter(Boolean);

  if (parts.length === 0) return null;

  const categoryName = (slug: string) => {
    const category = categories.find((item) => item.slug === slug);
    return category
      ? locale === "ta"
        ? category.nameTa
        : category.name
      : t("category");
  };
  let crumbs: Crumb[] = [];

  if (parts[0] === "vendor") {
    crumbs = [
      { label: t("vendorDashboard"), href: "/vendor/dashboard" },
    ];
    if (parts[1] === "list" && parts[2]?.startsWith("step-")) {
      const step = Number(parts[2].slice(5));
      const stepKeys = [
        "step-1",
        "step-2",
        "step-3",
        "step-4",
        "step-5",
        "step-6",
      ] as const;
      crumbs.push({
        label: t("listing"),
      });
      if (Number.isInteger(step) && step >= 1 && step <= stepKeys.length) {
        crumbs.push({ label: wizardT(stepKeys[step - 1]) });
      }
    } else if (parts[1] && parts[1] !== "dashboard") {
      const vendorPages: Record<string, string> = {
        login: "vendorLogin",
        register: "vendorRegister",
        subscription: "subscription",
        products: "vendorProducts",
        bookings: "vendorBookings",
        payouts: "wallet",
        profile: "vendorProfile",
        support: "support",
      };
      const key = vendorPages[parts[1]];
      if (key) crumbs.push({ label: t(key) });
    }
  } else if (parts[0] === "admin") {
    crumbs = [{ label: t("adminDashboard"), href: "/admin/dashboard" }];
    if (parts[1] && parts[1] !== "dashboard") {
      const adminPages: Record<string, string> = {
        vendors: "adminVendors",
        payouts: "adminPayouts",
        cms: "adminCms",
        support: "support",
      };
      const key = adminPages[parts[1]];
      if (key) crumbs.push({ label: t(key) });
    }
  } else if (parts[0] === "category" && parts[1]) {
    crumbs = [
      { label: t("home"), href: "/" },
      { label: categoryName(parts[1]) },
    ];
  } else if (parts[0] === "product") {
    crumbs = [
      { label: t("home"), href: "/" },
      { label: t("product") },
    ];
  } else if (parts[0] === "checkout") {
    crumbs = [
      { label: t("home"), href: "/" },
      { label: t("checkout") },
    ];
  } else if (parts[0] === "customer") {
    crumbs = [{ label: t("home"), href: "/" }];
    if (parts[1] === "booking" && parts[2]) {
      crumbs.push(
        { label: t("customerBookings"), href: "/customer/bookings" },
        { label: t("bookingDetails") },
      );
    } else if (parts[1]) {
      const customerPages: Record<string, string> = {
        login: "customerLogin",
        register: "customerRegister",
        bookings: "customerBookings",
        profile: "customerProfile",
        support: "support",
      };
      const key = customerPages[parts[1]];
      if (key) crumbs.push({ label: t(key) });
    }
  }

  if (crumbs.length === 0) return null;

  return (
    <nav
      aria-label={t("label")}
      className="page-shell py-3 text-sm text-[#526a70]"
    >
      <ol className="flex flex-wrap items-center gap-2">
        {crumbs.map((crumb, index) => (
          <li key={`${crumb.label}-${index}`} className="flex items-center gap-2">
            {index > 0 && <span aria-hidden="true">/</span>}
            {crumb.href && index < crumbs.length - 1 ? (
              <Link
                href={crumb.href}
                className="font-semibold hover:text-[#173544]"
              >
                {crumb.label}
              </Link>
            ) : (
              <span
                aria-current={index === crumbs.length - 1 ? "page" : undefined}
                className={
                  index === crumbs.length - 1
                    ? "font-semibold text-[#173544]"
                    : undefined
                }
              >
                {crumb.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
