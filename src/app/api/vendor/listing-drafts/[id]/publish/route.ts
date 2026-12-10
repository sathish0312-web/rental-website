import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import {
  completeListingSchema,
  listingDraftRecord,
  specsFromText,
  splitAccessories,
} from "@/lib/listing-draft";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    include: {
      subscriptions: {
        where: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        take: 1,
      },
    },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  if (vendor.kycStatus !== "APPROVED") {
    return NextResponse.json({ errorCode: "KYC_REQUIRED" }, { status: 403 });
  }
  if (vendor.subscriptions.length === 0) {
    return NextResponse.json(
      { errorCode: "SUBSCRIPTION_REQUIRED" },
      { status: 403 },
    );
  }

  const draft = await prisma.listingDraft.findFirst({
    where: { id, vendorId: vendor.id },
  });
  if (!draft) {
    return NextResponse.json({ errorCode: "DRAFT_NOT_FOUND" }, { status: 404 });
  }
  const parsed = completeListingSchema.safeParse(
    listingDraftRecord(draft.data),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { errorCode: "LISTING_INCOMPLETE" },
      { status: 422 },
    );
  }
  const category = await prisma.category.findFirst({
    where: { id: parsed.data.categoryId, isVisible: true },
    select: { id: true },
  });
  if (!category) {
    return NextResponse.json({ errorCode: "CATEGORY_UNAVAILABLE" }, { status: 409 });
  }

  const product = await prisma.$transaction(async (transaction) => {
    const createdProduct = await transaction.product.create({
      data: {
        vendorId: vendor.id,
        categoryId: category.id,
        district: vendor.district,
        title: parsed.data.title,
        brand: parsed.data.brand,
        model: parsed.data.model,
        modelYear: parsed.data.modelYear,
        description: parsed.data.specs,
        condition: parsed.data.condition,
        specs: specsFromText(parsed.data.specs) as Prisma.InputJsonValue,
        accessories: splitAccessories(parsed.data.accessories),
        dailyRent: parsed.data.dailyRent,
        securityDeposit: parsed.data.securityDeposit,
        minRentalDays: parsed.data.minRentalDays,
        stock: parsed.data.stock,
        area: parsed.data.area,
        deliveryAvailable: parsed.data.deliveryAvailable,
        deliveryFee: parsed.data.deliveryAvailable ? parsed.data.deliveryFee : 0,
        imageUrls: parsed.data.photos,
        status: "ACTIVE",
        availability: "AVAILABLE",
      },
      select: { id: true },
    });
    await transaction.listingDraft.delete({ where: { id: draft.id } });
    return createdProduct;
  });

  return NextResponse.json({ productId: product.id }, { status: 201 });
}
