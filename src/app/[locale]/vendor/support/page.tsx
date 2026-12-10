import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SupportCenter } from "@/components/customer-support";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function VendorSupportPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect({
      href: "/vendor/login?callbackUrl=%2Fvendor%2Fsupport",
      locale,
    });
    return null;
  }
  if (session.user.role !== "VENDOR") {
    redirect({ href: "/", locale });
    return null;
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }

  const tickets = await prisma.supportTicket.findMany({
    where: { vendorId: vendor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      subject: true,
      message: true,
      status: true,
      priority: true,
      adminReply: true,
      createdAt: true,
    },
  });
  const statusT = await getTranslations("SupportStatuses");
  const priorityT = await getTranslations("SupportPriorities");
  const dateFormatter = new Intl.DateTimeFormat(
    locale === "ta" ? "ta-IN" : "en-IN",
    { dateStyle: "medium", timeZone: "Asia/Kolkata" },
  );

  return (
    <SupportCenter
      audience="vendor"
      tickets={tickets.map((ticket) => ({
        ...ticket,
        createdAt: dateFormatter.format(ticket.createdAt),
      }))}
      statusLabels={{
        OPEN: statusT("OPEN"),
        IN_PROGRESS: statusT("IN_PROGRESS"),
        RESOLVED: statusT("RESOLVED"),
        CLOSED: statusT("CLOSED"),
      }}
      priorityLabels={{
        LOW: priorityT("LOW"),
        NORMAL: priorityT("NORMAL"),
        HIGH: priorityT("HIGH"),
        URGENT: priorityT("URGENT"),
      }}
    />
  );
}
