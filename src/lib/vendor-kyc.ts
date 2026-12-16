import type { KycStatus } from "@prisma/client";

export function isDevKycBypassEnabled(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  bypassFlag: string | undefined = process.env.ENABLE_DEV_KYC_BYPASS,
) {
  return (
    nodeEnv !== "production" &&
    bypassFlag === "true"
  );
}

export function isVendorKycEligibleForListings(
  status: string,
  bypassEnabled = isDevKycBypassEnabled(),
) {
  return (
    status === "APPROVED" ||
    (bypassEnabled &&
      (status === "PENDING" || status === "UNDER_REVIEW"))
  );
}

export function hasApprovedVendorDocuments(
  certificates: { type: string; reviewStatus: string }[],
) {
  const hasBusinessDocument = certificates.some(
    (certificate) =>
      (certificate.type === "RENTAL_CERTIFICATE" ||
        certificate.type === "TRADE_LICENSE") &&
      certificate.reviewStatus === "APPROVED",
  );
  const hasIdentityDocument = certificates.some(
    (certificate) =>
      (certificate.type === "AADHAAR" || certificate.type === "PAN") &&
      certificate.reviewStatus === "APPROVED",
  );
  return hasBusinessDocument && hasIdentityDocument;
}

export function getVendorKycListingFilter(
  bypassEnabled = isDevKycBypassEnabled(),
): { kycStatus: { in: KycStatus[] } } {
  const statuses: KycStatus[] = bypassEnabled
    ? ["APPROVED", "PENDING", "UNDER_REVIEW"]
    : ["APPROVED"];
  return { kycStatus: { in: statuses } };
}
