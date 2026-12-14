import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DISTRICT_SPOTLIGHT_PRICE } from "@/lib/subscription-plans";
import { getRazorpayPaymentProvider } from "@/lib/payments/razorpay";
import { isVendorKycEligibleForListings } from "@/lib/vendor-kyc";

const boostSchema = z.object({ productId: z.string().trim().min(1).max(64) });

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
  const parsed = boostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_BOOST" }, { status: 400 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: {
      id: true,
      kycStatus: true,
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        take: 1,
        select: { id: true },
      },
    },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  if (
    !isVendorKycEligibleForListings(vendor.kycStatus) ||
    vendor.subscriptions.length === 0
  ) {
    return NextResponse.json({ errorCode: "VERIFIED_SUBSCRIPTION_REQUIRED" }, { status: 403 });
  }
  const product = await prisma.product.findFirst({
    where: {
      id: parsed.data.productId,
      vendorId: vendor.id,
      status: "ACTIVE",
    },
    select: { id: true, district: true },
  });
  if (!product) {
    return NextResponse.json({ errorCode: "PRODUCT_NOT_FOUND" }, { status: 404 });
  }
  const existingBoost = await prisma.listingBoost.findFirst({
    where: {
      productId: product.id,
      startsAt: { lte: new Date() },
      endsAt: { gt: new Date() },
    },
    select: { id: true },
  });
  if (existingBoost) {
    return NextResponse.json({ errorCode: "BOOST_ALREADY_ACTIVE" }, { status: 409 });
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

  const amountInPaise = DISTRICT_SPOTLIGHT_PRICE * 100;
  const { boost, transaction } = await prisma.$transaction(async (tx) => {
    const newBoost = await tx.listingBoost.create({
      data: {
        productId: product.id,
        vendorId: vendor.id,
        district: product.district,
        startsAt: new Date(),
        endsAt: new Date(),
        feePaid: DISTRICT_SPOTLIGHT_PRICE,
      },
      select: { id: true },
    });
    const newTransaction = await tx.transaction.create({
      data: {
        userId: session.user.id,
        listingBoostId: newBoost.id,
        type: "LISTING_BOOST",
        status: "CREATED",
        amount: DISTRICT_SPOTLIGHT_PRICE,
        provider: simulator ? "dev" : "razorpay",
      },
    });
    return { boost: newBoost, transaction: newTransaction };
  });

  if (simulator) {
    const orderId = `dev_boost_${transaction.id}`;
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { providerOrderId: orderId },
    });
    return NextResponse.json({
      mode: "SIMULATOR",
      boostId: boost.id,
      transactionId: transaction.id,
      amount: amountInPaise,
      currency: "INR",
    });
  }
  if (!razorpayProvider) {
    throw new Error("Razorpay provider initialization unexpectedly failed.");
  }

  try {
    const order = await razorpayProvider.createOrder({
      amount: amountInPaise,
      receipt: `boost_${boost.id.slice(-24)}`,
      notes: { boostId: boost.id, vendorId: vendor.id },
    });
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { providerOrderId: order.id, status: "PENDING" },
    });
    return NextResponse.json({
      mode: "RAZORPAY",
      boostId: boost.id,
      transactionId: transaction.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
    });
  } catch (error) {
    await prisma.$transaction([
      prisma.transaction.update({
        where: { id: transaction.id },
        data: { status: "FAILED" },
      }),
      prisma.listingBoost.delete({ where: { id: boost.id } }),
    ]);
    console.error("Razorpay boost order creation failed.", error);
    return NextResponse.json({ errorCode: "PAYMENT_ORDER_FAILED" }, { status: 502 });
  }
}
