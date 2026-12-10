import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ticketSchema = z.object({
  subject: z.string().trim().min(5).max(120),
  message: z.string().trim().min(10).max(5000),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_TICKET" }, { status: 400 });
  }

  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }

  const ticket = await prisma.supportTicket.create({
    data: {
      userId: session.user.id,
      vendorId: vendor.id,
      ...parsed.data,
      status: "OPEN",
      priority: "NORMAL",
    },
    select: { id: true, status: true, createdAt: true },
  });
  return NextResponse.json(
    {
      id: ticket.id,
      status: ticket.status,
      createdAt: ticket.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
