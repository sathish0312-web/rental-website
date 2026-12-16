import type { Prisma } from "@prisma/client";
import { activateVendorSubscription } from "@/lib/vendor-subscription";

export const VENDOR_LAUNCH_PROMO_DURATION_MS = 60 * 24 * 60 * 60 * 1000;

export function getVendorLaunchPromoEndDate(startsAt: Date) {
  return new Date(startsAt.getTime() + VENDOR_LAUNCH_PROMO_DURATION_MS);
}

export function isVendorLaunchPromoActive(
  startsAt: Date | null | undefined,
  now = new Date(),
) {
  if (!startsAt) return false;
  return (
    startsAt.getTime() <= now.getTime() &&
    now.getTime() < getVendorLaunchPromoEndDate(startsAt).getTime()
  );
}

export function getEffectiveVendorCommissionPercent({
  startsAt,
  planCommissionPercent,
  platformCommissionPercent,
  now = new Date(),
}: {
  startsAt: Date | null | undefined;
  planCommissionPercent?: number | null;
  platformCommissionPercent: number;
  now?: Date;
}) {
  if (isVendorLaunchPromoActive(startsAt, now)) return 0;
  return planCommissionPercent ?? platformCommissionPercent;
}

export function parseVendorLaunchPromoStartDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const startsAt = new Date(`${value}T00:00:00.000+05:30`);
  if (Number.isNaN(startsAt.getTime())) return null;
  const dateInIndia = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(startsAt);
  return dateInIndia === value ? startsAt : null;
}

export function formatVendorLaunchPromoStartDate(startsAt: Date | null) {
  if (!startsAt) return "";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(startsAt);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

export async function grantVendorLaunchPromoSubscription(
  tx: Prisma.TransactionClient,
  vendorId: string,
  startsAt: Date,
  now = new Date(),
) {
  if (!isVendorLaunchPromoActive(startsAt, now)) return false;

  const existingGrant = await tx.vendorSubscription.findUnique({
    where: {
      vendorId_launchPromoStartsAt: {
        vendorId,
        launchPromoStartsAt: startsAt,
      },
    },
    select: { id: true },
  });
  if (existingGrant) return false;

  const activeSubscription = await tx.vendorSubscription.findFirst({
    where: {
      vendorId,
      status: "ACTIVE",
      renewsAt: { gt: now },
    },
    select: { id: true },
  });
  if (activeSubscription) return false;

  const [plan, vendor] = await Promise.all([
    tx.subscriptionPlan.findUnique({
      where: { slug: "business-plus" },
      select: { id: true },
    }),
    tx.vendor.findUnique({
      where: { id: vendorId },
      select: { id: true, kycStatus: true },
    }),
  ]);
  if (!plan) throw new Error("The Business Plus subscription plan is missing.");
  if (!vendor) throw new Error("The vendor for the launch promotion is missing.");

  const subscription = await tx.vendorSubscription.create({
    data: {
      vendorId,
      planId: plan.id,
      billingCycle: "MONTHLY",
      status: "ACTIVE",
      amount: 0,
      startsAt: now,
      renewsAt: getVendorLaunchPromoEndDate(startsAt),
      autoDeductFromPayout: false,
      launchPromoStartsAt: startsAt,
    },
    select: { id: true },
  });

  if (vendor.kycStatus === "APPROVED") {
    await activateVendorSubscription(tx, subscription.id, now);
  }
  return true;
}

export async function grantVendorLaunchPromoToEligibleVendors(
  tx: Prisma.TransactionClient,
  startsAt: Date,
  now = new Date(),
) {
  if (!isVendorLaunchPromoActive(startsAt, now)) return 0;

  const vendors = await tx.vendor.findMany({
    where: {
      subscriptions: {
        none: {
          status: "ACTIVE",
          renewsAt: { gt: now },
        },
      },
    },
    select: { id: true },
  });
  let granted = 0;
  for (const vendor of vendors) {
    if (
      await grantVendorLaunchPromoSubscription(
        tx,
        vendor.id,
        startsAt,
        now,
      )
    ) {
      granted += 1;
    }
  }
  return granted;
}
