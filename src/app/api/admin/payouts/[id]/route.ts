import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const payoutSchema = z.object({
  reference: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9._/-]+$/),
});

class PayoutSettlementError extends Error {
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
  const parsed = payoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_REFERENCE" }, { status: 400 });
  }
  const { id } = await params;
  const payout = await prisma.payout.findUnique({
    where: { id },
    select: {
      id: true,
      vendorId: true,
      bookingId: true,
      grossRent: true,
      commission: true,
      deliveryAmount: true,
      netAmount: true,
      status: true,
    },
  });
  if (!payout) {
    return NextResponse.json({ errorCode: "PAYOUT_NOT_FOUND" }, { status: 404 });
  }
  if (payout.status !== "ELIGIBLE" && payout.status !== "PENDING") {
    return NextResponse.json({ errorCode: "INVALID_PAYOUT_STATE" }, { status: 409 });
  }

  const now = new Date();
  try {
    await prisma.$transaction(
      async (tx) => {
        const deductions = await tx.payoutDeduction.aggregate({
          where: { payoutId: payout.id },
          _sum: { amount: true },
        });
        const payableAmount = payout.netAmount.sub(
          deductions._sum.amount ?? new Prisma.Decimal(0),
        );
        if (payableAmount.lessThanOrEqualTo(0)) {
          throw new PayoutSettlementError("PAYOUT_FULLY_DEDUCTED");
        }
        const updated = await tx.payout.updateMany({
          where: {
            id: payout.id,
            status: { in: ["ELIGIBLE", "PENDING"] },
          },
          data: {
            status: "PAID",
            reference: parsed.data.reference,
            paidAt: now,
          },
        });
        if (updated.count !== 1) {
          throw new PayoutSettlementError("PAYOUT_STATE_CHANGED");
        }

        await tx.transaction.create({
          data: {
            userId: session.user.id,
            bookingId: payout.bookingId,
            type: "PAYOUT",
            status: "SUCCEEDED",
            amount: payableAmount,
            provider: "manual",
            providerPaymentId: parsed.data.reference,
            verifiedAt: now,
          },
        });
        await tx.auditLog.create({
          data: {
            adminId: session.user.id,
            action: "VENDOR_PAYOUT_MARKED_PAID",
            targetType: "Payout",
            targetId: payout.id,
            metadata: {
              vendorId: payout.vendorId,
              bookingId: payout.bookingId,
              reference: parsed.data.reference,
              grossRent: payout.grossRent.toString(),
              commission: payout.commission.toString(),
              deliveryAmount: payout.deliveryAmount.toString(),
              netAmount: payableAmount.toString(),
              originalNetAmount: payout.netAmount.toString(),
            },
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ status: "PAID" });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { errorCode: "REFERENCE_ALREADY_USED" },
          { status: 409 },
        );
      }
      if (error.code === "P2034") {
        return NextResponse.json(
          { errorCode: "PAYOUT_STATE_CHANGED" },
          { status: 409 },
        );
      }
    }
    if (error instanceof PayoutSettlementError) {
      return NextResponse.json(
        { errorCode: error.errorCode },
        { status: 409 },
      );
    }
    throw error;
  }
}
