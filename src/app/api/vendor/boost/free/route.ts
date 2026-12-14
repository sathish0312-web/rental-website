import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isVendorKycEligibleForListings } from "@/lib/vendor-kyc";

const freeBoostSchema = z.object({ productId: z.string().trim().min(1).max(64) });

class FreeBoostError extends Error {
  constructor(
    readonly errorCode: string,
    readonly status: number,
  ) {
    super(errorCode);
  }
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
  const parsed = freeBoostSchema.safeParse(body);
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
        orderBy: { renewsAt: "desc" },
        take: 1,
        select: { plan: { select: { slug: true } } },
      },
    },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  if (
    !isVendorKycEligibleForListings(vendor.kycStatus) ||
    vendor.subscriptions[0]?.plan?.slug !== "business-plus"
  ) {
    return NextResponse.json({ errorCode: "FREE_BOOST_NOT_INCLUDED" }, { status: 403 });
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

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  try {
    await prisma.$transaction(
      async (tx) => {
        const alreadyUsed = await tx.listingBoost.count({
          where: {
            vendorId: vendor.id,
            feePaid: 0,
            createdAt: { gte: monthStart, lte: now },
          },
        });
        if (alreadyUsed > 0) {
          throw new FreeBoostError("FREE_BOOST_ALREADY_USED", 409);
        }
        await tx.listingBoost.create({
          data: {
            productId: product.id,
            vendorId: vendor.id,
            district: product.district,
            startsAt: now,
            endsAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
            feePaid: 0,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ active: true });
  } catch (error) {
    if (error instanceof FreeBoostError) {
      return NextResponse.json(
        { errorCode: error.errorCode },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json({ errorCode: "FREE_BOOST_ALREADY_USED" }, { status: 409 });
    }
    throw error;
  }
}
