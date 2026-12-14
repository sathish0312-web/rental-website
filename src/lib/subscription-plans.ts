import type { BillingCycle } from "@prisma/client";

export const DEFAULT_SUBSCRIPTION_PLANS = [
  {
    slug: "basic-verified",
    name: "Basic Verified",
    monthlyPrice: 100,
    annualPrice: 999,
    maxActiveListings: 10,
    commissionPct: 10,
  },
  {
    slug: "business-plus",
    name: "Business Plus",
    monthlyPrice: 249,
    annualPrice: 2499,
    maxActiveListings: 35,
    commissionPct: 9,
  },
  {
    slug: "unlimited-pro",
    name: "Unlimited Pro",
    monthlyPrice: 449,
    annualPrice: 4499,
    maxActiveListings: null,
    commissionPct: 8,
  },
] as const;

export const DISTRICT_SPOTLIGHT_PRICE = 99;

export function getSubscriptionPrice(
  plan: { monthlyPrice: number | { toNumber(): number }; annualPrice: number | { toNumber(): number } },
  billingCycle: BillingCycle,
) {
  const price =
    billingCycle === "ANNUAL" ? plan.annualPrice : plan.monthlyPrice;
  return typeof price === "number" ? price : price.toNumber();
}

export function getSubscriptionExpiry(start: Date, billingCycle: BillingCycle) {
  const expiresAt = new Date(start);
  const day = expiresAt.getDate();
  expiresAt.setDate(1);
  expiresAt.setMonth(
    expiresAt.getMonth() + (billingCycle === "ANNUAL" ? 12 : 1),
  );
  const lastDay = new Date(
    expiresAt.getFullYear(),
    expiresAt.getMonth() + 1,
    0,
  ).getDate();
  expiresAt.setDate(Math.min(day, lastDay));
  return expiresAt;
}
