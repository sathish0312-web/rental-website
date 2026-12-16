import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { Analytics } from "@vercel/analytics/next";
import { authOptions } from "@/lib/auth";
import { routing } from "@/i18n/routing";
import { prisma } from "@/lib/prisma";
import { SiteBreadcrumbs } from "@/components/site-breadcrumbs";
import { SiteHeader } from "@/components/site-header";
import { PublicSiteChrome } from "@/components/public-site-chrome";
import "../globals.css";

export const metadata: Metadata = {
  title: "Rent Bee | Rent local, live more",
  description:
    "Discover verified rentals from trusted local shops across Tamil Nadu.",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const messages = await getMessages();
  const session = await getServerSession(authOptions);
  const categoryLinks = await prisma.category
    .findMany({
      where: { isVisible: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true, nameTa: true },
    })
    .catch((error: unknown) => {
      console.warn("Navigation categories could not be loaded.", error);
      return [];
    });
  const savedDistrict = (await cookies()).get("nammaRentDistrict")?.value;
  const districts = [
    "ALL",
    "CHENNAI",
    "MADURAI",
    "COIMBATORE",
    "TIRUCHIRAPPALLI",
    "SALEM",
    "TIRUNELVELI",
    "ERODE",
    "VELLORE",
  ];
  const initialDistrict = districts.includes(savedDistrict ?? "")
    ? savedDistrict ?? "ALL"
    : "ALL";

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          <PublicSiteChrome
            before={
              <>
                <SiteHeader
                  initialDistrict={initialDistrict}
                  vendorSignedIn={session?.user?.role === "VENDOR"}
                  customerSignedIn={session?.user?.role === "CUSTOMER"}
                  adminSignedIn={session?.user?.role === "ADMIN"}
                />
                <SiteBreadcrumbs categories={categoryLinks} />
              </>
            }
            after={
              <footer className="site-footer mt-20 border-t py-8">
                <div className="page-shell flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span>© {new Date().getFullYear()} Rent Bee</span>
                  <span>Tamil Nadu rentals, made local.</span>
                </div>
              </footer>
            }
          >
            {children}
          </PublicSiteChrome>
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
