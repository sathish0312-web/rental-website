import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
}
