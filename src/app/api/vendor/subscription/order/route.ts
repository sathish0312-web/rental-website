import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRazorpayPaymentProvider } from "@/lib/payments/razorpay";

function isDevSimulatorEnabled() {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR === "true"
  );
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        take: 1,
      },
    },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  if (vendor.subscriptions.length > 0) {
    return NextResponse.json(
      { errorCode: "SUBSCRIPTION_ACTIVE" },
      { status: 409 },
    );
  }

  const settings = await prisma.settings.findUnique({ where: { id: "platform" } });
  if (!settings) {
    return NextResponse.json({ errorCode: "SETTINGS_UNAVAILABLE" }, { status: 503 });
  }
  const amount = settings.monthlySubscriptionFee.toNumber();
  const amountInPaise = Math.round(amount * 100);
  if (!Number.isSafeInteger(amountInPaise) || amountInPaise < 100) {
    return NextResponse.json({ errorCode: "INVALID_SUBSCRIPTION_FEE" }, { status: 503 });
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
    const newSubscription = await tx.subscription.create({
      data: {
        vendorId: vendor.id,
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
      notes: { subscriptionId: subscription.id, vendorId: vendor.id },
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
      prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: "CANCELLED" },
      }),
    ]);
    console.error("Razorpay order creation failed.", error);
    return NextResponse.json({ errorCode: "PAYMENT_ORDER_FAILED" }, { status: 502 });
  }
}
