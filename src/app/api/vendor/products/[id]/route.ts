import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
  const product = await prisma.product.findFirst({
    where: { id, vendorId: vendor.id },
    select: { id: true },
  });
  if (!product) {
    return NextResponse.json({ errorCode: "PRODUCT_NOT_FOUND" }, { status: 404 });
  }
  if (
    parsed.data.status === "ACTIVE" &&
    (vendor.kycStatus !== "APPROVED" || vendor.subscriptions.length === 0)
  ) {
    return NextResponse.json({ errorCode: "LISTING_RIGHTS_REQUIRED" }, { status: 403 });
  }

  const updated = await prisma.product.update({
    where: { id: product.id },
    data: parsed.data,
    select: { id: true, status: true, availability: true },
  });
  return NextResponse.json(updated);
}
