import { z } from "zod";
import { NextResponse } from "next/server";
import { markBookingPaid } from "@/lib/booking-otp";
import { prisma } from "@/lib/prisma";
import { getRazorpayPaymentProvider } from "@/lib/payments/razorpay";
import { activateVendorSubscription } from "@/lib/vendor-subscription";
import { sendSystemeIoBookingEvent } from "@/lib/integrations/systeme-io";

export const runtime = "nodejs";

const webhookSchema = z.object({
  event: z.string(),
  payload: z
    .object({
      payment: z
        .object({
          entity: z.object({
            id: z.string(),
            order_id: z.string(),
            amount: z.number().int().nonnegative(),
            currency: z.string(),
          }),
        })
        .optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const signature = request.headers.get("x-razorpay-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature." }, { status: 400 });
  }

  const rawBody = await request.text();
  let provider: ReturnType<typeof getRazorpayPaymentProvider>;
  try {
    provider = getRazorpayPaymentProvider();
  } catch {
    return NextResponse.json(
      { error: "Payment webhook is not configured." },
      { status: 503 },
    );
  }
  if (!provider.verifyWebhook(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid webhook body." }, { status: 400 });
  }
  const parsed = webhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid webhook event." }, { status: 400 });
  }
  if (parsed.data.event !== "payment.captured") {
    return NextResponse.json({ received: true, ignored: true });
  }

  const payment = parsed.data.payload?.payment?.entity;
  if (!payment) {
    return NextResponse.json({ error: "Captured payment is missing." }, { status: 400 });
  }

  const paymentTransaction = await prisma.transaction.findUnique({
    where: { providerOrderId: payment.order_id },
    include: {
      subscription: true,
      booking: { select: { id: true } },
      listingBoost: { select: { id: true } },
    },
  });
  if (!paymentTransaction) {
    return NextResponse.json({ error: "Payment order not found." }, { status: 404 });
  }
  if (
    payment.currency !== "INR" ||
    payment.amount !== Math.round(paymentTransaction.amount.toNumber() * 100)
  ) {
    return NextResponse.json({ error: "Payment amount mismatch." }, { status: 400 });
  }
  if (paymentTransaction.status === "SUCCEEDED") {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.transaction.updateMany({
      where: {
        id: paymentTransaction.id,
        status: { in: ["CREATED", "PENDING"] },
      },
      data: {
        status: "SUCCEEDED",
        providerPaymentId: payment.id,
        verifiedAt: now,
      },
    });
    if (updated.count !== 1) return;

    if (paymentTransaction.type === "SUBSCRIPTION") {
      if (!paymentTransaction.subscription) {
        throw new Error("Subscription payment has no subscription record.");
      }
      await activateVendorSubscription(
        tx,
        paymentTransaction.subscription.id,
        now,
      );
      return;
    }

    if (paymentTransaction.type === "BOOKING_PAYMENT") {
      if (!paymentTransaction.booking) {
        throw new Error("Booking payment has no booking record.");
      }
      await markBookingPaid(tx, paymentTransaction.booking.id, now);
      return;
    }

    if (paymentTransaction.type === "LISTING_BOOST") {
      if (!paymentTransaction.listingBoost) {
        throw new Error("Listing boost payment has no boost record.");
      }
      await tx.listingBoost.update({
        where: { id: paymentTransaction.listingBoost.id },
        data: {
          startsAt: now,
          endsAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      return;
    }

    throw new Error(
      `Unsupported captured payment transaction type: ${paymentTransaction.type}`,
    );
  });

  if (paymentTransaction.type === "BOOKING_PAYMENT" && paymentTransaction.booking) {
    await sendSystemeIoBookingEvent(paymentTransaction.booking.id, "booking.paid");
  }

  return NextResponse.json({ received: true });
}
