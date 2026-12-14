import type { Prisma } from "@prisma/client";
import { getSubscriptionExpiry } from "@/lib/subscription-plans";

export async function activateVendorSubscription(
  tx: Prisma.TransactionClient,
  subscriptionId: string,
  now: Date,
) {
  const subscription = await tx.vendorSubscription.findUnique({
    where: { id: subscriptionId },
    select: {
      id: true,
      vendorId: true,
      billingCycle: true,
      planId: true,
      plan: { select: { id: true, maxActiveListings: true } },
    },
  });
  if (!subscription) {
    throw new Error("The subscription record is missing.");
  }
  const plan =
    subscription.plan ??
    (await tx.subscriptionPlan.findUnique({
      where: { slug: "basic-verified" },
      select: { id: true, maxActiveListings: true },
    }));
  if (!plan) throw new Error("The default subscription plan is missing.");
  if (!subscription.planId) {
    await tx.vendorSubscription.update({
      where: { id: subscription.id },
      data: { planId: plan.id },
    });
  }

  await tx.vendorSubscription.updateMany({
    where: {
      vendorId: subscription.vendorId,
      id: { not: subscription.id },
      status: "ACTIVE",
    },
    data: { status: "EXPIRED" },
  });
  await tx.vendorSubscription.update({
    where: { id: subscription.id },
    data: {
      status: "ACTIVE",
      startsAt: now,
      renewsAt: getSubscriptionExpiry(now, subscription.billingCycle),
    },
  });

  let activeCount = await tx.product.count({
    where: { vendorId: subscription.vendorId, status: "ACTIVE" },
  });
  const limit = plan.maxActiveListings;
  if (limit !== null && limit !== undefined && activeCount > limit) {
    const excess = await tx.product.findMany({
      where: { vendorId: subscription.vendorId, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      skip: limit,
      select: { id: true },
    });
    await tx.product.updateMany({
      where: { id: { in: excess.map(({ id }) => id) } },
      data: { status: "INACTIVE", subscriptionPaused: true },
    });
    activeCount = limit;
  }
  const availableSlots =
    limit === null || limit === undefined
      ? Number.MAX_SAFE_INTEGER
      : Math.max(0, limit - activeCount);
  if (availableSlots === 0) return;

  const pausedProducts = await tx.product.findMany({
    where: {
      vendorId: subscription.vendorId,
      status: "INACTIVE",
      subscriptionPaused: true,
    },
    orderBy: { updatedAt: "asc" },
    take: availableSlots,
    select: { id: true },
  });
  if (pausedProducts.length > 0) {
    await tx.product.updateMany({
      where: { id: { in: pausedProducts.map(({ id }) => id) } },
      data: { status: "ACTIVE", subscriptionPaused: false },
    });
  }
}

export async function pauseVendorListings(
  tx: Prisma.TransactionClient,
  vendorId: string,
) {
  const activeSubscription = await tx.vendorSubscription.findFirst({
    where: {
      vendorId,
      status: "ACTIVE",
      renewsAt: { gt: new Date() },
    },
    select: { id: true },
  });
  if (activeSubscription) return;

  await tx.vendorSubscription.updateMany({
    where: { vendorId, status: "ACTIVE", renewsAt: { lte: new Date() } },
    data: { status: "EXPIRED" },
  });
  await tx.product.updateMany({
    where: { vendorId, status: "ACTIVE" },
    data: { status: "INACTIVE", subscriptionPaused: true },
  });
}
