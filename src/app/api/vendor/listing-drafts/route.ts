import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";

const createDraftSchema = z.object({ categoryId: z.string().min(1) });

async function getVendorId(userId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { userId },
    select: { id: true },
  });
  return vendor?.id;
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
  const parsed = createDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_CATEGORY" }, { status: 400 });
  }

  try {
    const vendorId = await getVendorId(session.user.id);
    if (!vendorId) {
      return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
    }
    const category = await prisma.category.findFirst({
      where: { id: parsed.data.categoryId, isVisible: true },
      select: { id: true },
    });
    if (!category) {
      return NextResponse.json({ errorCode: "CATEGORY_UNAVAILABLE" }, { status: 404 });
    }

    const draft = await prisma.listingDraft.create({
      data: {
        vendorId,
        currentStep: 2,
        data: { categoryId: category.id, photos: [] },
      },
      select: { id: true, currentStep: true },
    });
    return NextResponse.json(draft, { status: 201 });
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
