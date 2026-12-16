"use client";

import { signOut } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LanguageToggle } from "@/components/language-toggle";

const navigation = [
  { href: "/admin/dashboard", label: "dashboard", marker: "01" },
  { href: "/admin/vendors", label: "vendors", marker: "02" },
  { href: "/admin/payouts", label: "settlements", marker: "03" },
  { href: "/admin/cms", label: "content", marker: "04" },
  { href: "/admin/support", label: "support", marker: "05" },
  { href: "/admin/automations", label: "automations", marker: "06" },
] as const;

export function AdminWorkspace({
  children,
  adminName,
}: {
  children: React.ReactNode;
  adminName: string;
}) {
  const t = useTranslations("AdminShell");
  const locale = useLocale();
  const pathname = usePathname();

  function navLink(item: (typeof navigation)[number], mobile = false) {
    const active =
      pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition ${
          mobile ? "shrink-0 whitespace-nowrap" : ""
        } ${
          active
            ? "bg-[#f0c77d] text-[#102b38]"
            : "text-[#c8d6d3] hover:bg-white/10 hover:text-white"
        }`}
      >
        <span
          aria-hidden="true"
          className={`grid size-7 shrink-0 place-items-center rounded-lg text-[10px] font-black ${
            active ? "bg-[#102b38] text-[#f0c77d]" : "bg-white/10 text-[#9bd1c4]"
          }`}
        >
          {item.marker}
        </span>
        {t(item.label)}
      </Link>
    );
  }

  return (
    <div className="min-h-screen bg-[#edf2f1] text-[#172a35] md:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#0b1d2b] px-4 py-6 text-white md:flex">
        <Link href="/admin/dashboard" className="focus-ring mb-9 flex items-center gap-3 rounded-xl px-2">
          <span>
            <span className="block text-base font-bold leading-tight">
              Rent Bee
            </span>
            <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9bd1c4]">
              {t("adminConsole")}
            </span>
          </span>
        </Link>

        <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-[#829b9b]">
          {t("workspace")}
        </p>
        <nav aria-label={t("primaryNavigation")} className="grid gap-1">
          {navigation.map((item) => navLink(item))}
        </nav>

        <div className="mt-auto border-t border-white/10 pt-5">
          <Link
            href="/"
            className="focus-ring flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-[#c8d6d3] transition hover:bg-white/10 hover:text-white"
          >
            <span aria-hidden="true" className="grid size-7 place-items-center text-[#9bd1c4]">
              ↗
            </span>
            {t("storefront")}
          </Link>
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/[0.06] p-3">
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-[#24414b] text-xs font-bold text-[#f0c77d]"
            >
              {adminName.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-bold">{adminName}</span>
              <span className="block text-[10px] text-[#9bb0ad]">
                {t("administrator")}
              </span>
            </span>
            <button
              type="button"
              onClick={() =>
                void signOut({ callbackUrl: `/${locale}/admin/login` })
              }
              className="focus-ring rounded-lg px-2 py-1 text-[10px] font-bold text-[#d8e2de] hover:bg-white/10"
            >
              {t("signOut")}
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b border-[#dce5e1] bg-white/90 px-4 py-4 backdrop-blur sm:px-7">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 md:block">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#637b7d]">
                  {t("adminConsole")}
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#172a35]">
                  {t("welcome", { name: adminName })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <LanguageToggle surface="light" />
              <Link
                href="/"
                className="focus-ring rounded-full border border-[#dce5e1] px-3 py-2 text-xs font-bold text-[#315140] transition hover:bg-[#f4f7f4]"
              >
                {t("storefront")}
              </Link>
              <button
                type="button"
                onClick={() =>
                  void signOut({ callbackUrl: `/${locale}/admin/login` })
                }
                className="focus-ring rounded-full bg-[#102b38] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#214651] md:hidden"
              >
                {t("signOut")}
              </button>
            </div>
          </div>
          <nav
            aria-label={t("primaryNavigation")}
            className="mt-4 flex gap-2 overflow-x-auto pb-1 md:hidden"
          >
            {navigation.map((item) => navLink(item, true))}
          </nav>
        </header>
        <div className="min-w-0 py-2">{children}</div>
      </div>
    </div>
  );
}
