import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { listingDraftRecord, listingStepSchemas } from "@/lib/listing-draft";
import {
  validateCategoryIdentity,
  validateCategorySpecifications,
} from "@/lib/category-specifications";
import { prisma } from "@/lib/prisma";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";

const stepSchema = z.object({
  step: z.union([z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  values: z.record(z.string(), z.unknown()),
});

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
  const requestData = stepSchema.safeParse(body);
  if (!requestData.success) {
    return NextResponse.json({ errorCode: "INVALID_STEP" }, { status: 400 });
  }
  const parsedValues = listingStepSchemas[requestData.data.step].safeParse(
    requestData.data.values,
  );
  if (!parsedValues.success) {
    return NextResponse.json({ errorCode: "INVALID_STEP_DATA" }, { status: 400 });
  }

  try {
    const vendor = await prisma.vendor.findUnique({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (!vendor) {
      return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
    }
    const draft = await prisma.listingDraft.findFirst({
      where: { id, vendorId: vendor.id },
      select: { id: true, currentStep: true, data: true },
    });
    if (!draft) {
      return NextResponse.json({ errorCode: "DRAFT_NOT_FOUND" }, { status: 404 });
    }
    if (requestData.data.step > draft.currentStep) {
      return NextResponse.json({ errorCode: "STEP_OUT_OF_ORDER" }, { status: 409 });
    }
    const categoryId = listingDraftRecord(draft.data).categoryId;
    if (typeof categoryId !== "string") {
      return NextResponse.json({ errorCode: "CATEGORY_UNAVAILABLE" }, { status: 409 });
    }
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { slug: true },
    });
    if (!category) {
      return NextResponse.json({ errorCode: "CATEGORY_UNAVAILABLE" }, { status: 409 });
    }
    const categoryFieldsValid =
      requestData.data.step === 2
        ? validateCategoryIdentity(category.slug, {
            brand: requestData.data.values.brand,
            model: requestData.data.values.model,
            modelYear: requestData.data.values.modelYear,
          }).success
        : requestData.data.step === 3
          ? validateCategorySpecifications(
              category.slug,
              requestData.data.values.categorySpecs,
            ).success
          : true;
    if (!categoryFieldsValid) {
      return NextResponse.json(
        { errorCode: "CATEGORY_FIELDS_INVALID" },
        { status: 400 },
      );
    }

    const nextData = {
      ...listingDraftRecord(draft.data),
      ...parsedValues.data,
    } as Prisma.InputJsonValue;
    const updated = await prisma.listingDraft.update({
      where: { id: draft.id },
      data: {
        data: nextData,
        currentStep: Math.max(draft.currentStep, requestData.data.step + 1),
      },
      select: { currentStep: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    if (isPrismaSchemaMismatch(error)) {
      console.error("Listing draft database schema is out of date.", error);
      return NextResponse.json(
        { errorCode: "DATABASE_SCHEMA_OUT_OF_SYNC" },
        { status: 503 },
      );
    }
    throw error;
  }
}
