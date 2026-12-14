import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { activateVendorSubscription } from "@/lib/vendor-subscription";

const simulationSchema = z.object({
  transactionId: z.string().min(1),
  outcome: z.enum(["SUCCEEDED", "FAILED"]),
});

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.ENABLE_DEV_PAYMENT_SIMULATOR !== "true"
  ) {
    return NextResponse.json({ errorCode: "SIMULATOR_DISABLED" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = simulationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_SIMULATION" }, { status: 400 });
  }

  const transaction = await prisma.transaction.findFirst({
    where: {
      id: parsed.data.transactionId,
      userId: session.user.id,
      type: "SUBSCRIPTION",
      provider: "dev",
      status: { in: ["CREATED", "PENDING"] },
    },
    include: { subscription: true },
  });
  if (!transaction?.subscription) {
    return NextResponse.json({ errorCode: "ORDER_NOT_FOUND" }, { status: 404 });
  }
  const subscriptionId = transaction.subscription.id;

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.transaction.updateMany({
      where: {
        id: transaction.id,
        status: { in: ["CREATED", "PENDING"] },
      },
      data: {
        status: parsed.data.outcome,
        providerPaymentId:
          parsed.data.outcome === "SUCCEEDED"
            ? `dev_payment_${transaction.id}`
            : null,
        verifiedAt: parsed.data.outcome === "SUCCEEDED" ? now : null,
      },
    });
    if (updated.count !== 1) {
      throw new Error("The subscription payment is no longer pending.");
    }
    if (parsed.data.outcome === "SUCCEEDED") {
      await activateVendorSubscription(tx, subscriptionId, now);
    } else {
      await tx.vendorSubscription.update({
        where: { id: subscriptionId },
        data: { status: "CANCELLED" },
      });
    }
  });

  return NextResponse.json({ status: parsed.data.outcome });
}
