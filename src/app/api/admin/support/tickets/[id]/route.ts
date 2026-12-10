import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ticketUpdateSchema = z
  .object({
    status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).optional(),
    adminReply: z.string().trim().min(1).max(5000).optional(),
  })
  .refine((value) => value.status !== undefined || value.adminReply !== undefined);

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
  const parsed = ticketUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_TICKET_UPDATE" }, { status: 400 });
  }
  const { id } = await params;

  const result = await prisma.$transaction(async (tx) => {
    const ticket = await tx.supportTicket.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!ticket) return null;

    const updated = await tx.supportTicket.update({
      where: { id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(parsed.data.adminReply ? { adminReply: parsed.data.adminReply } : {}),
      },
      select: { status: true },
    });
    await tx.auditLog.create({
      data: {
        adminId: session.user.id,
        action: "SUPPORT_TICKET_UPDATED",
        targetType: "SupportTicket",
        targetId: id,
        metadata: {
          previousStatus: ticket.status,
          status: updated.status,
          replyUpdated: Boolean(parsed.data.adminReply),
        },
      },
    });
    return updated;
  });
  if (!result) {
    return NextResponse.json({ errorCode: "TICKET_NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json(result);
}
