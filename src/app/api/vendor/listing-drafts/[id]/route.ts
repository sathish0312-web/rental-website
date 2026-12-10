import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { listingDraftRecord, listingStepSchemas } from "@/lib/listing-draft";
import { prisma } from "@/lib/prisma";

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
}
