import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const fraudUpdateSchema = z.object({
  status: z.enum(["REVIEWED", "DISMISSED"]),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ errorCode: "ADMIN_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = fraudUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_FRAUD_UPDATE" }, { status: 400 });
  }
  const { id } = await params;

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.fraudAlert.updateMany({
      where: { id, status: "OPEN" },
      data: { status: parsed.data.status },
    });
    if (updated.count !== 1) return false;
    await tx.auditLog.create({
      data: {
        adminId: session.user.id,
        action: `FRAUD_ALERT_${parsed.data.status}`,
        targetType: "FraudAlert",
        targetId: id,
      },
    });
    return true;
  });
  if (!result) {
    return NextResponse.json(
      { errorCode: "FRAUD_ALERT_NOT_OPEN" },
      { status: 409 },
    );
  }
  return NextResponse.json({ status: parsed.data.status });
}
