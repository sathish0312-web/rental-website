import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const bannerSchema = z.object({
  title: z.string().trim().min(1).max(120),
  titleTa: z.string().trim().min(1).max(120),
  active: z.boolean(),
});

const settingsSchema = z.object({
  commissionPercent: z.number().min(0).max(100).multipleOf(0.01),
  monthlySubscriptionFee: z.number().min(1).max(1_000_000).multipleOf(0.01),
  homepageBanners: z.array(bannerSchema).max(5),
});

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ errorCode: "ADMIN_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_SETTINGS" }, { status: 400 });
  }

  const { commissionPercent, monthlySubscriptionFee, homepageBanners } =
    parsed.data;
  await prisma.$transaction(async (tx) => {
    const previous = await tx.settings.findUnique({ where: { id: "platform" } });
    await tx.settings.upsert({
      where: { id: "platform" },
      update: {
        commissionPercent,
        monthlySubscriptionFee,
        homepageBanners,
      },
      create: {
        id: "platform",
        commissionPercent,
        monthlySubscriptionFee,
        homepageBanners,
      },
    });
    await tx.auditLog.create({
      data: {
        adminId: session.user.id,
        action: "PLATFORM_SETTINGS_UPDATED",
        targetType: "Settings",
        targetId: "platform",
        metadata: {
          before: previous
            ? {
                commissionPercent: previous.commissionPercent.toNumber(),
                monthlySubscriptionFee:
                  previous.monthlySubscriptionFee.toNumber(),
                homepageBanners: previous.homepageBanners,
              }
            : null,
          after: {
            commissionPercent,
            monthlySubscriptionFee,
            homepageBanners,
          },
        },
      },
    });
  });
  return NextResponse.json({ saved: true });
}
