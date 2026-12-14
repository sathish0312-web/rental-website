import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { VendorListingWizard } from "@/components/vendor-listing-wizard";
import { DatabaseSetupNotice } from "@/components/database-setup-notice";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";
import { listingDraftRecord } from "@/lib/listing-draft";
import {
  isDevKycBypassEnabled,
  isVendorKycEligibleForListings,
} from "@/lib/vendor-kyc";

type Props = {
  step: number;
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ draft?: string }>;
};

export async function VendorListingStepPage({
  step,
  params,
  searchParams,
}: Props) {
  const { locale } = await params;
  const query = await searchParams;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    const callbackUrl = `/vendor/list/step-${step}${
      query?.draft ? `?draft=${encodeURIComponent(query.draft)}` : ""
    }`;
    redirect({
      href: `/vendor/login?callbackUrl=${encodeURIComponent(callbackUrl)}`,
      locale,
    });
    return null;
  }
  if (session.user.role !== "VENDOR") {
    redirect({ href: "/", locale });
    return null;
  }

  const t = await getTranslations("VendorSubscription");
  const vendorQuery = prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        take: 1,
      },
    },
  });
  let vendor: Awaited<typeof vendorQuery>;
  try {
    vendor = await vendorQuery;
  } catch (error) {
    if (!isPrismaSchemaMismatch(error)) throw error;
    console.error("Vendor listing schema is not installed.", error);
    return (
      <DatabaseSetupNotice
        title={t("databaseSetupTitle")}
        message={t("databaseSetupError")}
      />
    );
  }
  if (!vendor) {
    redirect({ href: "/vendor/register", locale });
    return null;
  }

  const categories = await prisma.category.findMany({
    where: { isVisible: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, slug: true, name: true, nameTa: true, icon: true },
  });
  const draft = query?.draft
    ? await prisma.listingDraft.findFirst({
        where: { id: query.draft, vendorId: vendor.id },
      })
    : null;

  if (query?.draft && !draft) {
    redirect({ href: "/vendor/list/step-1", locale });
    return null;
  }
  if (step > 1 && !draft) {
    redirect({ href: "/vendor/list/step-1", locale });
    return null;
  }
  if (draft && step > draft.currentStep) {
    const nextStep = Math.min(draft.currentStep, 6);
    redirect({
      href: `/vendor/list/step-${nextStep}?draft=${draft.id}`,
      locale,
    });
    return null;
  }

  const recentDrafts =
    step === 1 && !draft
      ? await prisma.listingDraft.findMany({
          where: { vendorId: vendor.id },
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: { id: true, currentStep: true, data: true, updatedAt: true },
        })
      : [];
  const kycEligible = isVendorKycEligibleForListings(vendor.kycStatus);
  const kycBypassActive =
    isDevKycBypassEnabled() &&
    vendor.kycStatus !== "APPROVED" &&
    kycEligible;

  return (
    <VendorListingWizard
      step={step}
      locale={locale}
      draftId={draft?.id}
      draftData={draft ? listingDraftRecord(draft.data) : {}}
      categories={categories}
      recentDrafts={recentDrafts.map((savedDraft) => ({
        id: savedDraft.id,
        currentStep: savedDraft.currentStep,
        categoryId:
          typeof listingDraftRecord(savedDraft.data).categoryId === "string"
            ? String(listingDraftRecord(savedDraft.data).categoryId)
            : "",
        updatedAt: savedDraft.updatedAt.toISOString(),
      }))}
      kycApproved={kycEligible}
      kycBypassEnabled={kycBypassActive}
      kycBypassNotice={t("kycBypassNotice")}
      subscriptionActive={vendor.subscriptions.length > 0}
      blockedMessage={
        kycBypassActive
          ? t("subscriptionOnlyBlocked")
          : t("listingsBlocked")
      }
    />
  );
}
