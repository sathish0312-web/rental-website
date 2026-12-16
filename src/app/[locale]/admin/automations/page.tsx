import { getTranslations, setRequestLocale } from "next-intl/server";
import { SystemeIoAutomationControls } from "@/components/systeme-io-automation-controls";
import { getSystemeIoBookingWebhookUrl } from "@/lib/integrations/systeme-io";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminAutomationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([
    getTranslations("AdminAutomations"),
    prisma.settings.findUnique({
      where: { id: "platform" },
      select: {
        systemeIoBookingCreatedEnabled: true,
        systemeIoBookingPaidEnabled: true,
      },
    }),
  ]);
  const webhookConfigured = Boolean(
    getSystemeIoBookingWebhookUrl(
      process.env.SYSTEME_IO_BOOKING_WEBHOOK_URL,
    ),
  );

  return (
    <main className="page-shell py-10 sm:py-14">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66736d]">
          {t("description")}
        </p>
        <SystemeIoAutomationControls
          bookingCreatedEnabled={
            settings?.systemeIoBookingCreatedEnabled ?? true
          }
          bookingPaidEnabled={settings?.systemeIoBookingPaidEnabled ?? true}
          webhookConfigured={webhookConfigured}
        />
      </div>
    </main>
  );
}
