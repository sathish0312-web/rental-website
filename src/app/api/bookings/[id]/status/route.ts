import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "CUSTOMER") {
    return NextResponse.json({ errorCode: "CUSTOMER_REQUIRED" }, { status: 403 });
  }

  const { id } = await params;
  const booking = await prisma.booking.findFirst({
    where: { id, customerId: session.user.id },
    select: { status: true },
  });
  if (!booking) {
    return NextResponse.json({ errorCode: "BOOKING_NOT_FOUND" }, { status: 404 });
  }

  return NextResponse.json(
    { status: booking.status },
    { headers: { "Cache-Control": "no-store" } },
  );
}
