import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }
  const transactionId = new URL(request.url).searchParams.get("transactionId");
  if (!transactionId) {
    return NextResponse.json({ errorCode: "INVALID_TRANSACTION" }, { status: 400 });
  }
  const transaction = await prisma.transaction.findFirst({
    where: {
      id: transactionId,
      userId: session.user.id,
      type: "LISTING_BOOST",
    },
    select: { status: true },
  });
  if (!transaction) {
    return NextResponse.json({ errorCode: "ORDER_NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json(
    { status: transaction.status },
    { headers: { "Cache-Control": "no-store" } },
  );
}
