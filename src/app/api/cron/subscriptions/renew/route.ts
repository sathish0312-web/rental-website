import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSubscriptionPrice } from "@/lib/subscription-plans";
import { activateVendorSubscription } from "@/lib/vendor-subscription";
import {
  grantVendorLaunchPromoToEligibleVendors,
  isVendorLaunchPromoActive,
} from "@/lib/vendor-launch-promo";

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ errorCode: "CRON_NOT_CONFIGURED" }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ errorCode: "UNAUTHORIZED" }, { status: 401 });
  }

  const now = new Date();
  const promoSettings = await prisma.settings.findUnique({
    where: { id: "platform" },
    select: { vendorLaunchPromoStartsAt: true },
  });
  const promoStartsAt = promoSettings?.vendorLaunchPromoStartsAt;
  const launchPromoActive = isVendorLaunchPromoActive(
    promoStartsAt,
    now,
  );
  const dueSubscriptions = await prisma.vendorSubscription.findMany({
    where: { status: "ACTIVE", renewsAt: { lte: now } },
    orderBy: { renewsAt: "asc" },
    take: 200,
    include: {
      plan: true,
      vendor: { select: { id: true, userId: true } },
    },
  });
  let expired = 0;
  let renewedFromPayout = 0;

  for (const due of dueSubscriptions) {
    try {
      const renewed = await prisma.$transaction(
        async (tx) => {
          const changed = await tx.vendorSubscription.updateMany({
            where: {
              id: due.id,
              status: "ACTIVE",
              renewsAt: { lte: now },
            },
            data: { status: "EXPIRED" },
          });
          if (changed.count !== 1) return false;

          await tx.product.updateMany({
            where: { vendorId: due.vendorId, status: "ACTIVE" },
            data: { status: "INACTIVE", subscriptionPaused: true },
          });
          if (!due.autoDeductFromPayout || !due.plan || launchPromoActive) {
            return false;
          }

          const amount = getSubscriptionPrice(due.plan, due.billingCycle);
          let availableBalance = 0;
          const pendingPayouts = await tx.payout.findMany({
            where: {
              vendorId: due.vendorId,
              status: { in: ["PENDING", "ELIGIBLE"] },
            },
            orderBy: { createdAt: "asc" },
            include: { deductions: { select: { amount: true } } },
          });
          const payoutBalances = pendingPayouts.map((payout) => {
            const alreadyDeducted = payout.deductions.reduce(
              (sum, deduction) => sum + deduction.amount.toNumber(),
              0,
            );
            const balance = Math.max(0, payout.netAmount.toNumber() - alreadyDeducted);
            availableBalance += balance;
            return { payout, balance };
          });
          if (availableBalance < amount) return false;

          const nextSubscription = await tx.vendorSubscription.create({
            data: {
              vendorId: due.vendorId,
              planId: due.planId,
              billingCycle: due.billingCycle,
              autoDeductFromPayout: due.autoDeductFromPayout,
              status: "PENDING",
              amount,
            },
            select: { id: true },
          });
          const transaction = await tx.transaction.create({
            data: {
              userId: due.vendor.userId,
              subscriptionId: nextSubscription.id,
              type: "SUBSCRIPTION",
              status: "SUCCEEDED",
              amount,
              provider: "payout_balance",
              providerPaymentId: `payout_renewal_${nextSubscription.id}`,
              verifiedAt: now,
            },
          });

          let remaining = amount;
          for (const { payout, balance } of payoutBalances) {
            if (remaining <= 0) break;
            const deduction = Math.min(balance, remaining);
            if (deduction <= 0) continue;
            await tx.payoutDeduction.create({
              data: {
                payoutId: payout.id,
                vendorId: due.vendorId,
                subscriptionId: nextSubscription.id,
                amount: new Prisma.Decimal(deduction.toFixed(2)),
              },
            });
            remaining = Math.round((remaining - deduction) * 100) / 100;
          }
          if (remaining > 0) {
            throw new Error("Payout balance changed during subscription renewal.");
          }
          await activateVendorSubscription(tx, nextSubscription.id, now);
          return Boolean(transaction);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      if (renewed) renewedFromPayout += 1;
      else expired += 1;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        continue;
      }
      throw error;
    }
  }

  const promoGrants =
    launchPromoActive && promoStartsAt
      ? await prisma.$transaction((tx) =>
          grantVendorLaunchPromoToEligibleVendors(
            tx,
            promoStartsAt,
            now,
          ),
        )
      : 0;

  return NextResponse.json({ expired, renewedFromPayout, promoGrants });
}
