import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const planSchema = z.object({
  id: z.string().min(1),
  monthlyPrice: z.number().min(1).max(499.99).multipleOf(0.01),
  annualPrice: z.number().min(1).max(5999.88).multipleOf(0.01),
  maxActiveListings: z.number().int().min(1).max(100_000).nullable(),
  commissionPct: z.number().min(0).max(100).multipleOf(0.01),
});

const updateSchema = z.object({ plans: z.array(planSchema).length(3) });

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ errorCode: "ADMIN_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_PLANS" }, { status: 400 });
  }
  if (new Set(parsed.data.plans.map((plan) => plan.id)).size !== 3) {
    return NextResponse.json({ errorCode: "INVALID_PLANS" }, { status: 400 });
  }

  const existing = await prisma.subscriptionPlan.findMany({
    where: { id: { in: parsed.data.plans.map((plan) => plan.id) } },
  });
  if (existing.length !== 3) {
    return NextResponse.json({ errorCode: "PLAN_NOT_FOUND" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    for (const plan of parsed.data.plans) {
      const before = existing.find(({ id }) => id === plan.id);
      if (!before) continue;
      const updated = await tx.subscriptionPlan.update({
        where: { id: plan.id },
        data: {
          monthlyPrice: plan.monthlyPrice,
          annualPrice: plan.annualPrice,
          maxActiveListings: plan.maxActiveListings,
          commissionPct: plan.commissionPct,
        },
      });
      await tx.auditLog.create({
        data: {
          adminId: session.user.id,
          action: "SUBSCRIPTION_PLAN_UPDATED",
          targetType: "SubscriptionPlan",
          targetId: plan.id,
          metadata: {
            before: {
              monthlyPrice: before.monthlyPrice.toString(),
              annualPrice: before.annualPrice.toString(),
              maxActiveListings: before.maxActiveListings,
              commissionPct: before.commissionPct.toString(),
            },
            after: {
              monthlyPrice: updated.monthlyPrice.toString(),
              annualPrice: updated.annualPrice.toString(),
              maxActiveListings: updated.maxActiveListings,
              commissionPct: updated.commissionPct.toString(),
            },
          },
        },
      });
    }
  });
  return NextResponse.json({ saved: true });
}
