import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import {
  completeListingSchema,
  listingDraftRecord,
  splitAccessories,
} from "@/lib/listing-draft";
import { authOptions } from "@/lib/auth";
import {
  validateCategoryIdentity,
  validateCategorySpecifications,
} from "@/lib/category-specifications";
import { prisma } from "@/lib/prisma";
import { isVendorKycEligibleForListings } from "@/lib/vendor-kyc";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";

class ListingPublishError extends Error {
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
  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true, district: true, kycStatus: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  if (!isVendorKycEligibleForListings(vendor.kycStatus)) {
    return NextResponse.json({ errorCode: "KYC_REQUIRED" }, { status: 403 });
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
    select: { id: true, slug: true },
  });
  if (!category) {
    return NextResponse.json({ errorCode: "CATEGORY_UNAVAILABLE" }, { status: 409 });
  }
  const identity = validateCategoryIdentity(category.slug, {
    brand: parsed.data.brand,
    model: parsed.data.model,
    modelYear: parsed.data.modelYear,
  });
  const specifications = validateCategorySpecifications(
    category.slug,
    parsed.data.categorySpecs,
  );
  if (!identity.success || !specifications.success) {
    return NextResponse.json(
      { errorCode: "LISTING_INCOMPLETE" },
      { status: 422 },
    );
  }
  const brand =
    typeof identity.values.brand === "string" ? identity.values.brand : "";
  const model =
    typeof identity.values.model === "string" ? identity.values.model : "";
  const modelYear =
    typeof identity.values.modelYear === "number"
      ? identity.values.modelYear
      : null;

  try {
    const product = await prisma.$transaction(
      async (transaction) => {
        const now = new Date();
        const subscription = await transaction.vendorSubscription.findFirst({
          where: {
            vendorId: vendor.id,
            status: "ACTIVE",
            renewsAt: { gt: now },
          },
          orderBy: { renewsAt: "desc" },
          select: { plan: { select: { maxActiveListings: true } } },
        });
        if (!subscription) {
          throw new ListingPublishError("SUBSCRIPTION_REQUIRED", 403);
        }

        const activeListings = await transaction.product.count({
          where: { vendorId: vendor.id, status: "ACTIVE" },
        });
        const basicPlan = subscription.plan
          ? null
          : await transaction.subscriptionPlan.findUnique({
              where: { slug: "basic-verified" },
              select: { maxActiveListings: true },
            });
        const listingLimit = subscription.plan
          ? subscription.plan.maxActiveListings
          : basicPlan?.maxActiveListings ?? 10;
        if (listingLimit !== null && listingLimit !== undefined && activeListings >= listingLimit) {
          throw new ListingPublishError("LISTING_LIMIT_REACHED", 409);
        }

        const createdProduct = await transaction.product.create({
          data: {
            vendorId: vendor.id,
            categoryId: category.id,
            district: vendor.district,
            title: parsed.data.title,
            brand,
            model,
            modelYear,
            description: parsed.data.specs,
            condition: parsed.data.condition,
            specs: specifications.values as Prisma.InputJsonValue,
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
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ productId: product.id }, { status: 201 });
  } catch (error) {
    if (error instanceof ListingPublishError) {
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
    if (isPrismaSchemaMismatch(error)) {
      console.error("Listing publish database schema is out of date.", error);
      return NextResponse.json(
        { errorCode: "DATABASE_SCHEMA_OUT_OF_SYNC" },
        { status: 503 },
      );
    }
    throw error;
  }

}
