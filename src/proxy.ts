import createMiddleware from "next-intl/middleware";
import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { isAdminHostAllowed } from "@/lib/admin-host";

const handleI18nRouting = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const localeMatch = pathname.match(/^\/(en|ta)(?=\/|$)/);
  const locale = localeMatch?.[1] ?? "en";
  const pathWithoutLocale = localeMatch
    ? pathname.slice(localeMatch[0].length) || "/"
    : pathname;

  const isAdminApi = pathname.startsWith("/api/admin/");
  const isAdminRoute =
    pathWithoutLocale === "/admin" ||
    pathWithoutLocale.startsWith("/admin/") ||
    isAdminApi;
  if (
    isAdminRoute &&
    !isAdminHostAllowed(request.nextUrl.hostname)
  ) {
    return new NextResponse(null, { status: 404 });
  }
  if (isAdminApi) return NextResponse.next();

  if (
    pathWithoutLocale.startsWith("/admin") &&
    pathWithoutLocale !== "/admin/login"
  ) {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (token?.role !== "ADMIN") {
      const loginUrl = new URL(`/${locale}/admin/login`, request.url);
      loginUrl.searchParams.set(
        "callbackUrl",
        `${pathname}${request.nextUrl.search}`,
      );
      return NextResponse.redirect(loginUrl);
    }
  }

  if (
    pathWithoutLocale.startsWith("/vendor") &&
    pathWithoutLocale !== "/vendor/login" &&
    pathWithoutLocale !== "/vendor/register"
  ) {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });
    if (token?.role !== "VENDOR") {
      const loginUrl = new URL(`/${locale}/login`, request.url);
      loginUrl.searchParams.set("accountType", "vendor");
      loginUrl.searchParams.set(
        "callbackUrl",
        `${pathname}${request.nextUrl.search}`,
      );
      return NextResponse.redirect(loginUrl);
    }
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)", "/api/admin/:path*"],
};
