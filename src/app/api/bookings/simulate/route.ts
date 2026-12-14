import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { markBookingPaid } from "@/lib/booking-otp";
import { sendSystemeIoBookingEvent } from "@/lib/integrations/systeme-io";
import { prisma } from "@/lib/prisma";

const simulationSchema = z.object({
  transactionId: z.string().min(1),
  outcome: z.enum(["SUCCEEDED", "FAILED"]),
});

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR !== "true"
  ) {
    return NextResponse.json({ errorCode: "SIMULATOR_DISABLED" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "CUSTOMER") {
    return NextResponse.json({ errorCode: "CUSTOMER_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = simulationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_SIMULATION" }, { status: 400 });
  }

  const transaction = await prisma.transaction.findFirst({
    where: {
      id: parsed.data.transactionId,
      userId: session.user.id,
      type: "BOOKING_PAYMENT",
      provider: "dev",
      status: { in: ["CREATED", "PENDING"] },
    },
    include: { booking: { select: { id: true, status: true } } },
  });
  if (!transaction?.booking || transaction.booking.status !== "PENDING_PAYMENT") {
    return NextResponse.json({ errorCode: "ORDER_NOT_FOUND" }, { status: 404 });
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.transaction.updateMany({
      where: {
        id: transaction.id,
        userId: session.user.id,
        status: { in: ["CREATED", "PENDING"] },
      },
      data: {
        status: parsed.data.outcome,
        providerPaymentId:
          parsed.data.outcome === "SUCCEEDED"
            ? `dev_booking_payment_${transaction.id}`
            : null,
        verifiedAt: parsed.data.outcome === "SUCCEEDED" ? now : null,
      },
    });
    if (updated.count !== 1) {
      throw new Error("The development payment is no longer pending.");
    }

    if (parsed.data.outcome === "SUCCEEDED") {
      await markBookingPaid(tx, transaction.booking!.id, now);
    } else {
      const cancelled = await tx.booking.updateMany({
        where: { id: transaction.booking!.id, status: "PENDING_PAYMENT" },
        data: { status: "CANCELLED" },
      });
      if (cancelled.count !== 1) {
        throw new Error("Only a pending booking can be cancelled.");
      }
    }
  });

  if (parsed.data.outcome === "SUCCEEDED") {
    await sendSystemeIoBookingEvent(transaction.booking.id, "booking.paid");
  }

  return NextResponse.json({
    status: parsed.data.outcome,
    bookingId: transaction.booking.id,
  });
}
