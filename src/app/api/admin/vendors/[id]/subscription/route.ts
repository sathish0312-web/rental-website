import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSubscriptionExpiry } from "@/lib/subscription-plans";
import { activateVendorSubscription } from "@/lib/vendor-subscription";

const subscriptionActionSchema = z.object({
  action: z.enum(["GRANT", "EXTEND", "REVOKE"]).default("GRANT"),
  reason: z.string().trim().min(5).max(500),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
  planId: z.string().min(1).optional(),
});

class AdminSubscriptionError extends Error {
  constructor(readonly errorCode: string) {
    super(errorCode);
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ errorCode: "ADMIN_REQUIRED" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = subscriptionActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_REQUEST" }, { status: 400 });
  }
  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { id },
    select: { id: true, shopName: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }

  const now = new Date();
  try {
    const expiresAt = await prisma.$transaction(
      async (tx) => {
        const activeSubscription = await tx.vendorSubscription.findFirst({
          where: {
            vendorId: vendor.id,
            status: "ACTIVE",
            renewsAt: { gt: now },
          },
          orderBy: { renewsAt: "desc" },
          select: { id: true, planId: true, billingCycle: true, renewsAt: true },
        });

        if (parsed.data.action === "REVOKE") {
          if (!activeSubscription) {
            throw new AdminSubscriptionError("SUBSCRIPTION_NOT_ACTIVE");
          }
          await tx.vendorSubscription.update({
            where: { id: activeSubscription.id },
            data: { status: "CANCELLED" },
          });
          await tx.product.updateMany({
            where: { vendorId: vendor.id, status: "ACTIVE" },
            data: { status: "INACTIVE", subscriptionPaused: true },
          });
          await tx.auditLog.create({
            data: {
              adminId: session.user.id,
              action: "VENDOR_SUBSCRIPTION_REVOKED",
              targetType: "Vendor",
              targetId: vendor.id,
              reason: parsed.data.reason,
              metadata: {
                shopName: vendor.shopName,
                subscriptionId: activeSubscription.id,
              },
            },
          });
          return null;
        }

        if (parsed.data.action === "EXTEND") {
          if (!activeSubscription?.renewsAt) {
            throw new AdminSubscriptionError("SUBSCRIPTION_NOT_ACTIVE");
          }
          const nextExpiry = getSubscriptionExpiry(
            activeSubscription.renewsAt,
            activeSubscription.billingCycle,
          );
          await tx.vendorSubscription.update({
            where: { id: activeSubscription.id },
            data: { renewsAt: nextExpiry },
          });
          await tx.auditLog.create({
            data: {
              adminId: session.user.id,
              action: "VENDOR_SUBSCRIPTION_EXTENDED",
              targetType: "Vendor",
              targetId: vendor.id,
              reason: parsed.data.reason,
              metadata: {
                shopName: vendor.shopName,
                subscriptionId: activeSubscription.id,
                expiresAt: nextExpiry.toISOString(),
              },
            },
          });
          return nextExpiry;
        }

        if (activeSubscription) {
          throw new AdminSubscriptionError("SUBSCRIPTION_ALREADY_ACTIVE");
        }
        const pendingTransaction = await tx.transaction.findFirst({
          where: {
            type: "SUBSCRIPTION",
            status: { in: ["CREATED", "PENDING"] },
            subscription: {
              is: { vendorId: vendor.id, status: "PENDING" },
            },
          },
          select: { id: true },
        });
        if (pendingTransaction) {
          throw new AdminSubscriptionError("PAYMENT_PENDING");
        }
        const plan =
          parsed.data.planId
            ? await tx.subscriptionPlan.findFirst({
                where: { id: parsed.data.planId, isActive: true },
                select: { id: true },
              })
            : await tx.subscriptionPlan.findFirst({
                where: { slug: "basic-verified", isActive: true },
                select: { id: true },
              });
        if (!plan) throw new AdminSubscriptionError("PLAN_NOT_FOUND");

        const newSubscription = await tx.vendorSubscription.create({
          data: {
            vendorId: vendor.id,
            planId: plan.id,
            billingCycle: parsed.data.billingCycle,
            status: "PENDING",
            amount: 0,
          },
          select: { id: true },
        });
        await activateVendorSubscription(tx, newSubscription.id, now);
        const active = await tx.vendorSubscription.findUniqueOrThrow({
          where: { id: newSubscription.id },
          select: { renewsAt: true },
        });
        await tx.auditLog.create({
          data: {
            adminId: session.user.id,
            action: "SUBSCRIPTION_COMPED",
            targetType: "Vendor",
            targetId: vendor.id,
            reason: parsed.data.reason,
            metadata: {
              shopName: vendor.shopName,
              subscriptionId: newSubscription.id,
              planId: plan.id,
              amountWaived: true,
              billingCycle: parsed.data.billingCycle,
              expiresAt: active.renewsAt?.toISOString(),
            },
          },
        });
        return active.renewsAt;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({
      status: parsed.data.action === "REVOKE" ? "CANCELLED" : "ACTIVE",
      expiresAt: expiresAt?.toISOString() ?? null,
    });
  } catch (error) {
    if (error instanceof AdminSubscriptionError) {
      return NextResponse.json({ errorCode: error.errorCode }, { status: 409 });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { errorCode: "SUBSCRIPTION_STATE_CHANGED" },
        { status: 409 },
      );
    }
    throw error;
  }
}
