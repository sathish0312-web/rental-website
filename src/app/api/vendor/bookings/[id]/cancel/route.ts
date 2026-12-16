import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

class CancellationError extends Error {
  constructor(
    readonly errorCode: string,
    readonly status: number,
  ) {
    super(errorCode);
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_PROFILE_REQUIRED" }, { status: 403 });
  }

  const { id } = await params;
  try {
    const refundRequired = await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findFirst({
          where: { id, vendorId: vendor.id },
          select: {
            status: true,
            commissionAmount: true,
            transactions: {
              where: { type: "BOOKING_PAYMENT", status: "SUCCEEDED" },
              select: { amount: true },
              take: 1,
            },
          },
        });
        if (!booking) {
          throw new CancellationError("BOOKING_NOT_FOUND", 404);
        }
        if (booking.status !== "PAID") {
          throw new CancellationError("INVALID_BOOKING_STATE", 409);
        }
        const payment = booking.transactions[0];
        if (!payment || !payment.amount.equals(booking.commissionAmount)) {
          throw new CancellationError("PAYMENT_NOT_CONFIRMED", 409);
        }

        const updated = await tx.booking.updateMany({
          where: { id, vendorId: vendor.id, status: "PAID" },
          data: { status: "CANCELLED" },
        });
        if (updated.count !== 1) {
          throw new CancellationError("BOOKING_STATE_CHANGED", 409);
        }
        return booking.commissionAmount.greaterThan(0);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ status: "CANCELLED", refundRequired });
  } catch (error) {
    if (error instanceof CancellationError) {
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
        { errorCode: "BOOKING_STATE_CHANGED" },
        { status: 409 },
      );
    }
    throw error;
  }
}
