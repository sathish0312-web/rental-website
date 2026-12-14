import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSubscriptionPrice } from "@/lib/subscription-plans";
import { getRazorpayPaymentProvider } from "@/lib/payments/razorpay";

const orderSchema = z.object({
  planId: z.string().trim().min(1).max(64),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]),
  autoDeductFromPayout: z.boolean().default(false),
});

function isDevSimulatorEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR === "true"
  );
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_SUBSCRIPTION" }, { status: 400 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true, shopName: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }

  const plan = await prisma.subscriptionPlan.findFirst({
    where: { id: parsed.data.planId, isActive: true },
  });
  if (!plan) {
    return NextResponse.json({ errorCode: "PLAN_NOT_FOUND" }, { status: 404 });
  }
  if (plan.monthlyPrice.toNumber() >= 500) {
    return NextResponse.json({ errorCode: "PLAN_PRICE_LIMIT" }, { status: 409 });
  }
  const amount = getSubscriptionPrice(plan, parsed.data.billingCycle);
  const amountInPaise = Math.round(amount * 100);
  if (!Number.isSafeInteger(amountInPaise) || amountInPaise < 100) {
    return NextResponse.json({ errorCode: "INVALID_SUBSCRIPTION_FEE" }, { status: 503 });
  }

  const currentSubscription = await prisma.vendorSubscription.findFirst({
    where: {
      vendorId: vendor.id,
      status: "ACTIVE",
      renewsAt: { gt: new Date() },
    },
    orderBy: { renewsAt: "desc" },
    select: { planId: true, billingCycle: true },
  });
  if (
    currentSubscription?.planId === plan.id &&
    currentSubscription.billingCycle === parsed.data.billingCycle
  ) {
    return NextResponse.json({ errorCode: "SUBSCRIPTION_ACTIVE" }, { status: 409 });
  }

  const simulator = isDevSimulatorEnabled();
  let razorpayProvider: ReturnType<typeof getRazorpayPaymentProvider> | null = null;
  if (!simulator) {
    try {
      razorpayProvider = getRazorpayPaymentProvider();
    } catch {
      return NextResponse.json({ errorCode: "PAYMENT_NOT_CONFIGURED" }, { status: 503 });
    }
  }

  const { subscription, transaction } = await prisma.$transaction(async (tx) => {
    const newSubscription = await tx.vendorSubscription.create({
      data: {
        vendorId: vendor.id,
        planId: plan.id,
        billingCycle: parsed.data.billingCycle,
        autoDeductFromPayout: parsed.data.autoDeductFromPayout,
        status: "PENDING",
        amount,
      },
    });
    const newTransaction = await tx.transaction.create({
      data: {
        userId: session.user.id,
        subscriptionId: newSubscription.id,
        type: "SUBSCRIPTION",
        status: "CREATED",
        amount,
        provider: simulator ? "dev" : "razorpay",
      },
    });
    return { subscription: newSubscription, transaction: newTransaction };
  });

  if (simulator) {
    const orderId = `dev_sub_${transaction.id}`;
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { providerOrderId: orderId },
    });
    return NextResponse.json({
      mode: "SIMULATOR",
      transactionId: transaction.id,
      amount,
      currency: "INR",
    });
  }

  if (!razorpayProvider) {
    throw new Error("Razorpay provider initialization unexpectedly failed.");
  }

  try {
    const order = await razorpayProvider.createOrder({
      amount: amountInPaise,
      receipt: `sub_${subscription.id.slice(-24)}`,
      notes: {
        subscriptionId: subscription.id,
        vendorId: vendor.id,
        planSlug: plan.slug,
        billingCycle: parsed.data.billingCycle,
      },
    });
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { providerOrderId: order.id, status: "PENDING" },
    });
    return NextResponse.json({
      mode: "RAZORPAY",
      transactionId: transaction.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      vendorName: vendor.shopName,
    });
  } catch (error) {
    await prisma.$transaction([
      prisma.transaction.update({
        where: { id: transaction.id },
        data: { status: "FAILED" },
      }),
      prisma.vendorSubscription.update({
        where: { id: subscription.id },
        data: { status: "CANCELLED" },
      }),
    ]);
    console.error("Razorpay order creation failed.", error);
    return NextResponse.json({ errorCode: "PAYMENT_ORDER_FAILED" }, { status: 502 });
  }
}
