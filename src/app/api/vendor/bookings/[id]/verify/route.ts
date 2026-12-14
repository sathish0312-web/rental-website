import { Prisma } from "@prisma/client";
import { compare } from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const verificationSchema = z.object({
  stage: z.enum(["PICKUP", "RETURN"]),
  code: z.string().regex(/^\d{4}$/),
});

class VerificationError extends Error {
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
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = verificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_VERIFICATION" }, { status: 400 });
  }

  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_PROFILE_REQUIRED" }, { status: 403 });
  }

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const booking = await tx.booking.findFirst({
          where: { id, vendorId: vendor.id },
          select: {
            status: true,
            rentAmount: true,
            commissionAmount: true,
            deliveryFee: true,
            vendorPayoutAmount: true,
            pickupOtpHash: true,
            returnOtpHash: true,
            pickupOtpAttempts: true,
            returnOtpAttempts: true,
          },
        });
        if (!booking) throw new VerificationError("BOOKING_NOT_FOUND", 404);

        const isPickup = parsed.data.stage === "PICKUP";
        const expectedStatus = isPickup ? "PAID" : "PICKED_UP";
        const nextStatus = isPickup ? "PICKED_UP" : "COMPLETED";
        const attempts = isPickup
          ? booking.pickupOtpAttempts
          : booking.returnOtpAttempts;
        const hash = isPickup ? booking.pickupOtpHash : booking.returnOtpHash;

        if (booking.status !== expectedStatus) {
          throw new VerificationError("INVALID_BOOKING_STATE", 409);
        }
        if (attempts >= 5) {
          throw new VerificationError("OTP_ATTEMPTS_EXCEEDED", 429);
        }
        if (!hash) {
          throw new VerificationError("OTP_UNAVAILABLE", 409);
        }

        const valid = await compare(parsed.data.code, hash);
        if (!valid) {
          const changed = await tx.booking.updateMany({
            where: {
              id,
              vendorId: vendor.id,
              status: expectedStatus,
              ...(isPickup
                ? { pickupOtpAttempts: { lt: 5 } }
                : { returnOtpAttempts: { lt: 5 } }),
            },
            data: isPickup
              ? { pickupOtpAttempts: { increment: 1 } }
              : { returnOtpAttempts: { increment: 1 } },
          });
          if (changed.count !== 1) {
            throw new VerificationError("OTP_ATTEMPTS_EXCEEDED", 429);
          }
          return { errorCode: "INVALID_OTP" as const };
        }

        const changed = await tx.booking.updateMany({
          where: {
            id,
            vendorId: vendor.id,
            status: expectedStatus,
            ...(isPickup
              ? { pickupOtpAttempts: { lt: 5 } }
              : { returnOtpAttempts: { lt: 5 } }),
          },
          data: { status: nextStatus },
        });
        if (changed.count !== 1) {
          throw new VerificationError("INVALID_BOOKING_STATE", 409);
        }
        if (!isPickup) {
          await tx.payout.create({
            data: {
              vendorId: vendor.id,
              bookingId: id,
              grossRent: booking.rentAmount,
              commission: booking.commissionAmount,
              deliveryAmount: booking.deliveryFee,
              netAmount: booking.vendorPayoutAmount,
              status: "PENDING",
            },
          });
        }
        return { status: nextStatus };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if ("errorCode" in result) {
      return NextResponse.json(result, { status: 400 });
    }
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof VerificationError) {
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
