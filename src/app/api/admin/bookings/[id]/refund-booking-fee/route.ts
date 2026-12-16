import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const refundSchema = z.object({
  reference: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9._/-]+$/),
});

class RefundError extends Error {
  constructor(
    readonly errorCode: string,
    readonly status: number,
  ) {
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
  const parsed = refundSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_REFERENCE" }, { status: 400 });
  }

  const { id } = await params;
  const booking = await prisma.booking.findUnique({
    where: { id },
    select: {
      id: true,
      customerId: true,
      status: true,
      commissionAmount: true,
      transactions: {
        where: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
        select: { id: true, amount: true },
        take: 1,
      },
    },
  });
  if (!booking) {
    return NextResponse.json({ errorCode: "BOOKING_NOT_FOUND" }, { status: 404 });
  }
  if (booking.status !== "CANCELLED") {
    return NextResponse.json({ errorCode: "INVALID_BOOKING_STATE" }, { status: 409 });
  }
  if (!booking.commissionAmount.greaterThan(0)) {
    return NextResponse.json({ errorCode: "NO_REFUND_REQUIRED" }, { status: 409 });
  }
  const payment = booking.transactions[0];
  if (!payment || !payment.amount.equals(booking.commissionAmount)) {
    return NextResponse.json({ errorCode: "PAYMENT_NOT_CONFIRMED" }, { status: 409 });
  }

  const now = new Date();
  try {
    await prisma.$transaction(
      async (tx) => {
        const updated = await tx.transaction.updateMany({
          where: {
            id: payment.id,
            status: "SUCCEEDED",
            amount: booking.commissionAmount,
          },
          data: { status: "REFUNDED" },
        });
        if (updated.count !== 1) {
          throw new RefundError("INVALID_BOOKING_STATE", 409);
        }

        await tx.transaction.create({
          data: {
            userId: booking.customerId,
            bookingId: booking.id,
            type: "BOOKING_REFUND",
            status: "REFUNDED",
            amount: booking.commissionAmount,
            provider: "manual",
            providerPaymentId: parsed.data.reference,
            verifiedAt: now,
          },
        });
        await tx.auditLog.create({
          data: {
            adminId: session.user.id,
            action: "BOOKING_COMMISSION_REFUNDED",
            targetType: "Booking",
            targetId: booking.id,
            reason: "Vendor cancellation; Rent Bee booking commission refund recorded.",
            metadata: {
              reference: parsed.data.reference,
              amount: booking.commissionAmount.toString(),
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ status: "REFUNDED" });
  } catch (error) {
    if (error instanceof RefundError) {
      return NextResponse.json(
        { errorCode: error.errorCode },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2034")
    ) {
      return NextResponse.json(
        {
          errorCode:
            error.code === "P2002"
              ? "REFERENCE_ALREADY_USED"
              : "BOOKING_STATE_CHANGED",
        },
        { status: 409 },
      );
    }
    throw error;
  }
}
