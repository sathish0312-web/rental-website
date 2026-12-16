import { getServerSession } from "next-auth";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { VendorReviewActions } from "@/components/vendor-review-actions";
import { AdminSubscriptionActions } from "@/components/admin-subscription-actions";
import { VendorDocumentReviewActions } from "@/components/vendor-document-review-actions";
import { Link } from "@/i18n/navigation";
import { hasApprovedVendorDocuments } from "@/lib/vendor-kyc";

export const dynamic = "force-dynamic";

const statusMessage: Record<string, string> = {
  PENDING: "pending",
  UNDER_REVIEW: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SUSPENDED: "suspended",
};

export default async function AdminVendorsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<{ status?: string }>;
}) {
  const { locale } = await params;
  const queryParams = await searchParams;
  setRequestLocale(locale);
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect({
      href: "/admin/login?callbackUrl=%2Fadmin%2Fvendors",
      locale,
    });
    return null;
  }
  if (session.user.role !== "ADMIN") {
    redirect({ href: "/", locale });
    return null;
  }

  const t = await getTranslations("AdminVendors");
  const districtT = await getTranslations("Districts");
  const validStatuses = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;
  const selectedStatus = validStatuses.find(
    (status) => status === queryParams?.status,
  );
  const now = new Date();
  const vendors = await prisma.vendor.findMany({
    where: selectedStatus
      ? {
          kycStatus:
            selectedStatus === "PENDING"
              ? { in: ["PENDING", "UNDER_REVIEW"] }
              : selectedStatus,
        }
      : undefined,
    include: {
      user: { select: { name: true, email: true, mobile: true } },
      certificates: {
        select: {
          id: true,
          type: true,
          originalName: true,
          storageKey: true,
          reviewStatus: true,
          reviewNote: true,
        },
        orderBy: { createdAt: "desc" },
      },
      subscriptions: {
        where: {
          status: "ACTIVE",
          renewsAt: { gt: now },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          status: true,
          renewsAt: true,
          plan: { select: { name: true } },
        },
      },
    },
    orderBy: [{ kycStatus: "asc" }, { createdAt: "asc" }],
  });

  const statusFilters = [
    { value: "", label: t("all") },
    { value: "PENDING", label: t("pending") },
    { value: "APPROVED", label: t("approved") },
    { value: "REJECTED", label: t("rejected") },
    { value: "SUSPENDED", label: t("suspended") },
  ];

  return (
    <main className="page-shell py-12 sm:py-16">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#738178]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66736d]">
            {t("description")}
          </p>
          <Link
            href="/admin/payouts"
            className="focus-ring mt-4 inline-flex rounded-full bg-[#111827] px-4 py-2 text-sm font-bold text-white"
          >
            {t("settlement")}
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {statusFilters.map((filter) => (
            <Link
              href={
                filter.value
                  ? `/admin/vendors?status=${filter.value}`
                  : "/admin/vendors"
              }
              key={filter.value || "all"}
              className={`focus-ring rounded-full px-4 py-2 text-sm font-semibold ${
                selectedStatus === filter.value ||
                (!selectedStatus && !filter.value)
                  ? "bg-[#111827] text-white"
                  : "border border-[#dce3db] bg-white text-[#52645a]"
              }`}
            >
              {filter.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-4">
        {vendors.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#bdcbbf] bg-white p-10 text-center text-[#66736d]">
            {t("noVendors")}
          </div>
        ) : (
          vendors.map((vendor) => {
            const subscription = vendor.subscriptions[0];
            const subscriptionActive =
              subscription?.status === "ACTIVE" &&
              Boolean(
                subscription.renewsAt &&
                  subscription.renewsAt > now,
              );

            return (
              <article
                key={vendor.id}
                className="soft-shadow rounded-3xl border border-[#e5e9e1] bg-white p-5 sm:p-7"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-bold">{vendor.shopName}</h2>
                      <span className="rounded-full bg-[#f0f3ee] px-3 py-1 text-xs font-bold text-[#52645a]">
                        {t(statusMessage[vendor.kycStatus] ?? "pending")}
                      </span>
                      <span className="rounded-full bg-[#eff5e4] px-3 py-1 text-xs font-bold text-[#526d3e]">
                        {subscriptionActive ? t("active") : t("inactive")}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[#66736d]">
                      {t("owner")}: {vendor.ownerName} ·{" "}
                      {districtT(vendor.district)} · {vendor.area}
                    </p>
                    <p className="mt-1 text-sm text-[#829087]">
                      {vendor.user.name} · {vendor.user.mobile ?? vendor.user.email ?? "—"} · {t("identityEnding")}{" "}
                      {vendor.aadhaarPanLast4}
                    </p>
                    <p className="mt-1 text-sm text-[#829087]">
                      {vendor.streetAddress}
                    </p>
                    {subscriptionActive && subscription && (
                      <p className="mt-1 text-xs font-semibold text-[#52645a]">
                        {subscription.plan?.name ?? "Legacy plan"} ·{" "}
                        {subscription.renewsAt
                          ? new Intl.DateTimeFormat(
                              locale === "ta" ? "ta-IN" : "en-IN",
                              { dateStyle: "medium", timeZone: "Asia/Kolkata" },
                            ).format(subscription.renewsAt)
                          : "—"}
                      </p>
                    )}
                    {vendor.kycReviewReason && (
                      <p className="mt-2 text-sm text-[#9b473e]">
                        {vendor.kycReviewReason}
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl bg-[#f4f6f1] px-4 py-3 text-sm lg:min-w-56">
                    <p className="font-semibold text-[#4c5c51]">
                      {t("documents")}
                    </p>
                    <p className="mt-1 text-xs text-[#7b887e]">
                      {t("reviewNote")}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {vendor.certificates.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#dce3db] p-3 text-sm text-[#7b887e]">
                      {t("noDocuments")}
                    </p>
                  ) : (
                    vendor.certificates.map((document) => (
                      <div
                        key={document.id}
                        className="rounded-xl border border-[#e7ebe4] p-3"
                      >
                        <p className="text-xs font-bold text-[#52645a]">
                            {t(`documentNames.${document.type}`)}
                        </p>
                        <p className="mt-1 truncate text-sm" title={document.originalName}>
                          {document.originalName}
                        </p>
                        <p className="mt-1 text-xs text-[#839087]">
                          {t("reviewStatus")}: {t(document.reviewStatus.toLowerCase())}
                        </p>
                        {document.reviewNote && (
                          <p className="mt-1 text-xs text-[#9b473e]">
                            {document.reviewNote}
                          </p>
                        )}
                        {document.reviewStatus === "PENDING" && (
                          <VendorDocumentReviewActions
                            vendorId={vendor.id}
                            documentId={document.id}
                          />
                        )}
                        {!document.storageKey.startsWith("private/demo/") && (
                          <a
                            href={`/api/admin/vendors/${vendor.id}/documents/${document.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-block text-xs font-semibold text-[#315f49] underline-offset-4 hover:underline"
                          >
                            {t("viewDocument")}
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <VendorReviewActions
                  vendorId={vendor.id}
                  status={vendor.kycStatus}
                  canApprove={
                    hasApprovedVendorDocuments(vendor.certificates) &&
                    Boolean(vendor.aadhaarPanLast4)
                  }
                />
                <AdminSubscriptionActions
                  vendorId={vendor.id}
                  active={subscriptionActive}
                />
              </article>
            );
          })
        )}
      </div>
    </main>
  );
}
