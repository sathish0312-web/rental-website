import { getServerSession } from "next-auth";
import { setRequestLocale } from "next-intl/server";
import { AdminSupportDashboard } from "@/components/admin-support-dashboard";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminSupportPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/customer/login?callbackUrl=%2Fadmin%2Fsupport",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  const [tickets, fraudAlerts] = await Promise.all([
    prisma.supportTicket.findMany({
      orderBy: [{ status: "asc" }, { priority: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        subject: true,
        message: true,
        status: true,
        priority: true,
        adminReply: true,
        createdAt: true,
        user: { select: { name: true, email: true, mobile: true } },
        vendor: { select: { shopName: true } },
      },
    }),
    prisma.fraudAlert.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        reason: true,
        status: true,
        createdAt: true,
        chat: {
          select: {
            body: true,
            bookingId: true,
            sender: { select: { name: true } },
          },
        },
      },
    }),
  ]);
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" },
  );

  return (
    <AdminSupportDashboard
      tickets={tickets.map((ticket) => ({
        ...ticket,
        createdAt: dateFormatter.format(ticket.createdAt),
      }))}
      fraudAlerts={fraudAlerts.map((alert) => ({
        ...alert,
        createdAt: dateFormatter.format(alert.createdAt),
      }))}
    />
  );
}
