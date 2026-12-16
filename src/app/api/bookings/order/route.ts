import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { calculateBookingQuote } from "@/lib/booking-quote";
import {
  assertBookingOtpEncryptionConfigured,
  markBookingPaid,
} from "@/lib/booking-otp";
import { parseRentalDateRange } from "@/lib/rental-dates";
import { getRazorpayPaymentProvider } from "@/lib/payments/razorpay";
import { sendSystemeIoBookingEvent } from "@/lib/integrations/systeme-io";
import { prisma } from "@/lib/prisma";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";
import { getEffectiveVendorCommissionPercent, isVendorLaunchPromoActive } from "@/lib/vendor-launch-promo";

export const runtime = "nodejs";

const bookingOrderSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  delivery: z.boolean(),
});

class BookingOrderError extends Error {
  constructor(
    readonly errorCode: string,
    readonly status: number,
  ) {
    super(errorCode);
  }
}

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
  if (session.user.role !== "CUSTOMER") {
    return NextResponse.json({ errorCode: "CUSTOMER_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = bookingOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_BOOKING" }, { status: 400 });
  }
  const initialDates = parseRentalDateRange(
    parsed.data.startDate,
    parsed.data.endDate,
    1,
  );
  if ("error" in initialDates) {
    return NextResponse.json(
      { errorCode: initialDates.error },
      { status: 400 },
    );
  }

  try {
    assertBookingOtpEncryptionConfigured();
  } catch (error) {
    console.error("Booking OTP encryption is not configured.", error);
    return NextResponse.json(
      { errorCode: "BOOKING_SECURITY_NOT_CONFIGURED" },
      { status: 503 },
    );
  }

  const settings = await prisma.settings.findUnique({ where: { id: "platform" } });
  if (!settings) {
    return NextResponse.json({ errorCode: "SETTINGS_UNAVAILABLE" }, { status: 503 });
  }

  const orderStartedAt = new Date();
  const launchPromoActive = isVendorLaunchPromoActive(
    settings.vendorLaunchPromoStartsAt,
    orderStartedAt,
  );
  const simulator = isDevSimulatorEnabled();
  let razorpayProvider: ReturnType<typeof getRazorpayPaymentProvider> | null = null;
  if (!simulator && !launchPromoActive) {
    try {
      razorpayProvider = getRazorpayPaymentProvider();
    } catch {
      return NextResponse.json(
        { errorCode: "PAYMENT_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
  }

  let booking: { id: string };
  let transaction: {
    id: string;
    provider: string;
    providerOrderId: string | null;
  };
  let vendorName: string;
  let totalPaise: number;
  let created = false;
  let launchPromoConfirmed = false;
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const subscriptionNow = new Date();
        const product = await tx.product.findFirst({
          where: {
            id: parsed.data.productId,
            status: "ACTIVE",
            availability: "AVAILABLE",
            category: { isVisible: true },
            vendor: {
              ...getVendorKycListingFilter(),
              subscriptions: {
                some: { status: "ACTIVE", renewsAt: { gt: new Date() } },
              },
            },
          },
          select: {
            id: true,
            vendorId: true,
            stock: true,
            dailyRent: true,
            securityDeposit: true,
            minRentalDays: true,
            deliveryAvailable: true,
            deliveryFee: true,
            vendor: {
              select: {
                shopName: true,
                subscriptions: {
                  where: {
                    status: "ACTIVE",
                    renewsAt: { gt: subscriptionNow },
                  },
                  orderBy: { renewsAt: "desc" },
                  take: 1,
                  select: { plan: { select: { commissionPct: true } } },
                },
              },
            },
          },
        });
        if (!product) throw new BookingOrderError("PRODUCT_UNAVAILABLE", 404);

        const dates = parseRentalDateRange(
          parsed.data.startDate,
          parsed.data.endDate,
          product.minRentalDays,
        );
        if ("error" in dates) {
          throw new BookingOrderError(dates.error, 400);
        }
        if (parsed.data.delivery && !product.deliveryAvailable) {
          throw new BookingOrderError("DELIVERY_UNAVAILABLE", 400);
        }

        const subscriptionPlanCommission =
          product.vendor.subscriptions[0]?.plan?.commissionPct ??
          (
            await tx.subscriptionPlan.findUnique({
              where: { slug: "basic-verified" },
              select: { commissionPct: true },
            })
          )?.commissionPct;
        const commissionPercent = getEffectiveVendorCommissionPercent({
          startsAt: settings.vendorLaunchPromoStartsAt,
          planCommissionPercent:
            subscriptionPlanCommission?.toNumber() ?? null,
          platformCommissionPercent: settings.commissionPercent.toNumber(),
          now: orderStartedAt,
        });
        const quote = calculateBookingQuote({
          dailyRent: product.dailyRent,
          securityDeposit: product.securityDeposit,
          deliveryAvailable: product.deliveryAvailable,
          deliveryFee: product.deliveryFee,
          deliverySelected: parsed.data.delivery,
          rentalDays: dates.rentalDays,
          commissionPercent: new Prisma.Decimal(commissionPercent),
        });
        const now = new Date();
        const existingBooking = await tx.booking.findFirst({
          where: {
            customerId: session.user.id,
            productId: product.id,
            startDate: dates.startDate,
            endDate: dates.endDate,
            status: "PENDING_PAYMENT",
          },
          select: {
            id: true,
            rentAmount: true,
            depositAmount: true,
            deliveryFee: true,
            commissionAmount: true,
            vendorPayoutAmount: true,
            transactions: {
              where: {
                type: "BOOKING_PAYMENT",
                status: { in: ["CREATED", "PENDING"] },
                provider: simulator ? "dev" : "razorpay",
              },
              orderBy: { createdAt: "desc" },
              take: 1,
              select: {
                id: true,
                provider: true,
                providerOrderId: true,
                amount: true,
              },
            },
          },
        });
        const existingTransaction = existingBooking?.transactions[0];
        if (
          existingBooking &&
          existingTransaction?.providerOrderId &&
          existingTransaction.amount.toNumber() === quote.totalAmount.toNumber() &&
          existingBooking.rentAmount.toNumber() === quote.rentAmount.toNumber() &&
          existingBooking.depositAmount.toNumber() === quote.depositAmount.toNumber() &&
          existingBooking.deliveryFee.toNumber() === quote.deliveryAmount.toNumber() &&
          existingBooking.commissionAmount.toNumber() === quote.commissionAmount.toNumber() &&
          existingBooking.vendorPayoutAmount.toNumber() === quote.vendorDirectAmount.toNumber()
        ) {
          const existingTotalPaise = existingTransaction.amount
            .mul(100)
            .toNumber();
          if (!Number.isSafeInteger(existingTotalPaise)) {
            throw new BookingOrderError("INVALID_BOOKING_AMOUNT", 400);
          }
          return {
            booking: { id: existingBooking.id },
            transaction: {
              id: existingTransaction.id,
              provider: existingTransaction.provider,
              providerOrderId: existingTransaction.providerOrderId,
            },
            vendorName: product.vendor.shopName,
            totalPaise: existingTotalPaise,
            created: false,
            launchPromoConfirmed: false,
          };
        }
        if (existingBooking) {
          if (existingTransaction) {
            await tx.transaction.updateMany({
              where: {
                id: existingTransaction.id,
                status: { in: ["CREATED", "PENDING"] },
              },
              data: { status: "FAILED" },
            });
          }
          await tx.booking.updateMany({
            where: { id: existingBooking.id, status: "PENDING_PAYMENT" },
            data: { status: "CANCELLED" },
          });
        }

        const overlappingBookings = await tx.booking.count({
          where: {
            productId: product.id,
            startDate: { lte: dates.endDate },
            endDate: { gte: dates.startDate },
            OR: [
              { status: { in: ["PAID", "PICKED_UP", "RETURNED", "DISPUTED"] } },
              { status: "PENDING_PAYMENT" },
            ],
          },
        });
        if (overlappingBookings >= product.stock) {
          throw new BookingOrderError("DATES_UNAVAILABLE", 409);
        }

        if (quote.totalPaise < 100 && !launchPromoActive) {
          throw new BookingOrderError("INVALID_BOOKING_AMOUNT", 400);
        }

        const createdBooking = await tx.booking.create({
          data: {
            customerId: session.user.id,
            vendorId: product.vendorId,
            productId: product.id,
            startDate: dates.startDate,
            endDate: dates.endDate,
            rentalDays: dates.rentalDays,
            rentAmount: quote.rentAmount,
            depositAmount: quote.depositAmount,
            deliveryFee: quote.deliveryAmount,
            commissionAmount: quote.commissionAmount,
            vendorPayoutAmount: quote.vendorPayoutAmount,
            paymentExpiresAt: new Date(now.getTime() + 15 * 60_000),
          },
          select: { id: true },
        });
        const createdTransaction = await tx.transaction.create({
          data: {
            userId: session.user.id,
            bookingId: createdBooking.id,
            type: "BOOKING_PAYMENT",
            status: launchPromoActive ? "SUCCEEDED" : "CREATED",
            amount: quote.totalAmount,
            provider: launchPromoActive
              ? "launch_promo"
              : simulator
                ? "dev"
                : "razorpay",
            ...(launchPromoActive
              ? {
                  providerPaymentId: `launch_promo_${createdBooking.id}`,
                  verifiedAt: new Date(),
                }
              : {}),
          },
          select: { id: true },
        });
        if (launchPromoActive) {
          await markBookingPaid(tx, createdBooking.id, new Date());
        }

        return {
          booking: createdBooking,
          transaction: {
            ...createdTransaction,
            provider: simulator ? "dev" : "razorpay",
            providerOrderId: null,
          },
          vendorName: product.vendor.shopName,
          totalPaise: quote.totalPaise,
          created: true,
          launchPromoConfirmed: launchPromoActive,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    booking = result.booking;
    transaction = result.transaction;
    vendorName = result.vendorName;
    totalPaise = result.totalPaise;
    created = result.created;
    launchPromoConfirmed = result.launchPromoConfirmed ?? false;
  } catch (error) {
    if (error instanceof BookingOrderError) {
      return NextResponse.json(
        { errorCode: error.errorCode },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { errorCode: "DATES_UNAVAILABLE" },
        { status: 409 },
      );
    }
    throw error;
  }

  if (created) {
    await sendSystemeIoBookingEvent(booking.id, "booking.created");
  }

  if (launchPromoConfirmed) {
    await sendSystemeIoBookingEvent(booking.id, "booking.paid");
    return NextResponse.json({
      mode: "PROMO",
      bookingId: booking.id,
    });
  }

  if (simulator) {
    const orderId =
      transaction.providerOrderId ?? `dev_booking_${transaction.id}`;
    if (!transaction.providerOrderId) {
      await prisma.transaction.update({
        where: { id: transaction.id },
        data: { providerOrderId: orderId },
      });
    }
    return NextResponse.json({
      mode: "SIMULATOR",
      bookingId: booking.id,
      transactionId: transaction.id,
      amount: totalPaise,
      currency: "INR",
    });
  }

  if (transaction.providerOrderId) {
    return NextResponse.json({
      mode: "RAZORPAY",
      bookingId: booking.id,
      transactionId: transaction.id,
      amount: totalPaise,
      currency: "INR",
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: transaction.providerOrderId,
      vendorName,
    });
  }

  if (!razorpayProvider) {
    throw new Error("Razorpay provider initialization unexpectedly failed.");
  }
  try {
    const order = await razorpayProvider.createOrder({
      amount: totalPaise,
      receipt: `book_${booking.id.slice(-24)}`,
      notes: { bookingId: booking.id, customerId: session.user.id },
    });
    await prisma.transaction.update({
      where: { id: transaction.id },
      data: { providerOrderId: order.id, status: "PENDING" },
    });
    return NextResponse.json({
      mode: "RAZORPAY",
      bookingId: booking.id,
      transactionId: transaction.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: order.id,
      vendorName,
    });
  } catch (error) {
    await prisma.$transaction([
      prisma.transaction.update({
        where: { id: transaction.id },
        data: { status: "FAILED" },
      }),
      prisma.booking.update({
        where: { id: booking.id },
        data: { status: "CANCELLED" },
      }),
    ]);
    console.error("Razorpay booking order creation failed.", error);
    return NextResponse.json(
      { errorCode: "PAYMENT_ORDER_FAILED" },
      { status: 502 },
    );
  }
}
