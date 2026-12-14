import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const settingsSchema = z.object({
  autoDeductFromPayout: z.boolean(),
});

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_SETTINGS" }, { status: 400 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  const active = await prisma.vendorSubscription.findFirst({
    where: {
      vendorId: vendor.id,
      status: "ACTIVE",
      renewsAt: { gt: new Date() },
    },
    orderBy: { renewsAt: "desc" },
    select: { id: true },
  });
  if (!active) {
    return NextResponse.json({ errorCode: "SUBSCRIPTION_REQUIRED" }, { status: 409 });
  }
  await prisma.vendorSubscription.update({
    where: { id: active.id },
    data: parsed.data,
  });
  return NextResponse.json({ saved: true });
}
