import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isVendorKycEligibleForListings } from "@/lib/vendor-kyc";

class ProductUpdateError extends Error {
  constructor(
    readonly errorCode: string,
    readonly status: number,
  ) {
    super(errorCode);
  }
}

const updateSchema = z
  .object({
    status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
    availability: z.enum(["AVAILABLE", "RENTED_OUT", "MAINTENANCE"]).optional(),
    dailyRent: z.number().min(1).max(1_000_000).optional(),
    securityDeposit: z.number().min(0).max(10_000_000).optional(),
    stock: z.number().int().min(0).max(500).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export async function PATCH(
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
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_PRODUCT_UPDATE" }, { status: 400 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true, kycStatus: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  const product = await prisma.product.findFirst({
    where: { id, vendorId: vendor.id },
    select: { id: true, status: true },
  });
  if (!product) {
    return NextResponse.json({ errorCode: "PRODUCT_NOT_FOUND" }, { status: 404 });
  }
  if (
    parsed.data.status === "ACTIVE" &&
    !isVendorKycEligibleForListings(vendor.kycStatus)
  ) {
    return NextResponse.json({ errorCode: "LISTING_RIGHTS_REQUIRED" }, { status: 403 });
  }

  try {
    const updated = await prisma.$transaction(
      async (tx) => {
        if (parsed.data.status === "ACTIVE" && product.status !== "ACTIVE") {
          const subscription = await tx.vendorSubscription.findFirst({
            where: {
              vendorId: vendor.id,
              status: "ACTIVE",
              renewsAt: { gt: new Date() },
            },
            orderBy: { renewsAt: "desc" },
            select: { plan: { select: { maxActiveListings: true } } },
          });
          if (!subscription) {
            throw new ProductUpdateError("LISTING_RIGHTS_REQUIRED", 403);
          }
          const basicPlan = subscription.plan
            ? null
            : await tx.subscriptionPlan.findUnique({
                where: { slug: "basic-verified" },
                select: { maxActiveListings: true },
              });
          const activeListings = await tx.product.count({
            where: { vendorId: vendor.id, status: "ACTIVE" },
          });
          const limit = subscription.plan
            ? subscription.plan.maxActiveListings
            : basicPlan?.maxActiveListings ?? 10;
          if (limit !== null && activeListings >= limit) {
            throw new ProductUpdateError("LISTING_LIMIT_REACHED", 409);
          }
        }
        return tx.product.update({
          where: { id: product.id },
          data: {
            ...parsed.data,
            ...(parsed.data.status
              ? { subscriptionPaused: false }
              : {}),
          },
          select: { id: true, status: true, availability: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof ProductUpdateError) {
      return NextResponse.json(
        { errorCode: error.errorCode },
        { status: error.status },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json({ errorCode: "LISTING_STATE_CHANGED" }, { status: 409 });
    }
    throw error;
  }
}
