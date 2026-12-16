import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { getSystemeIoBookingWebhookUrl } from "@/lib/integrations/systeme-io";
import { prisma } from "@/lib/prisma";

const automationSchema = z.object({
  event: z.enum(["booking.created", "booking.paid"]),
  enabled: z.boolean(),
});

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ errorCode: "ADMIN_REQUIRED" }, { status: 403 });
  }
  if (
    !getSystemeIoBookingWebhookUrl(
      process.env.SYSTEME_IO_BOOKING_WEBHOOK_URL,
    )
  ) {
    return NextResponse.json(
      { errorCode: "SYSTEME_IO_NOT_CONFIGURED" },
      { status: 409 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = automationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { errorCode: "INVALID_AUTOMATION_SETTING" },
      { status: 400 },
    );
  }

  const { event, enabled } = parsed.data;
  const field =
    event === "booking.created"
      ? "systemeIoBookingCreatedEnabled"
      : "systemeIoBookingPaidEnabled";
  await prisma.$transaction(async (transaction) => {
    const previous = await transaction.settings.findUnique({
      where: { id: "platform" },
      select: { systemeIoBookingCreatedEnabled: true, systemeIoBookingPaidEnabled: true },
    });
    await transaction.settings.upsert({
      where: { id: "platform" },
      update: { [field]: enabled },
      create: { id: "platform", [field]: enabled },
    });
    await transaction.auditLog.create({
      data: {
        adminId: session.user.id,
        action: "SYSTEME_IO_AUTOMATION_UPDATED",
        targetType: "Settings",
        targetId: "platform",
        metadata: {
          event,
          before: previous?.[field] ?? true,
          after: enabled,
        },
      },
    });
  });

  return NextResponse.json({ event, enabled });
}
