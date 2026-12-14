import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { getChatBlockReason } from "@/lib/chat-filter";
import { prisma } from "@/lib/prisma";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";

export const runtime = "nodejs";

const messageSchema = z.object({
  body: z.string().trim().min(1).max(1000),
  customerId: z.string().trim().min(1).max(64).optional(),
});

async function getEligibleProduct(productId: string) {
  return prisma.product.findFirst({
    where: {
      id: productId,
      status: "ACTIVE",
      availability: "AVAILABLE",
      category: { isVisible: true },
      vendor: {
        ...getVendorKycListingFilter(),
        subscriptions: {
          some: { status: "ACTIVE", renewsAt: { gt: new Date() } },
        },
      },
    },
    select: {
      id: true,
      vendorId: true,
      vendor: { select: { userId: true } },
    },
  });
}

async function authorizeConversation(
  productId: string,
  userId: string,
  role: string,
) {
  const product = await getEligibleProduct(productId);
  if (!product) return { error: "PRODUCT_UNAVAILABLE" as const };

  if (role === "CUSTOMER") {
    return { product, customerId: userId, viewerRole: "CUSTOMER" as const };
  }
  if (role === "VENDOR" && product.vendor.userId === userId) {
    return { product, customerId: null, viewerRole: "VENDOR" as const };
  }
  return { error: "CHAT_ACCESS_DENIED" as const };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  const { id } = await params;
  const access = await authorizeConversation(id, session.user.id, session.user.role);
  if ("error" in access) {
    const status = access.error === "PRODUCT_UNAVAILABLE" ? 404 : 403;
    return NextResponse.json({ errorCode: access.error }, { status });
  }

  const requestedCustomerId = new URL(request.url).searchParams.get("customerId");
  if (
    access.viewerRole === "VENDOR" &&
    requestedCustomerId &&
    requestedCustomerId.length > 64
  ) {
    return NextResponse.json({ errorCode: "INVALID_CONVERSATION" }, { status: 400 });
  }

  const messages = await prisma.chatMessage.findMany({
    where: {
      productId: access.product.id,
      delivered: true,
      ...(access.customerId
        ? { customerId: access.customerId }
        : requestedCustomerId
          ? { customerId: requestedCustomerId }
          : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      customerId: true,
      senderId: true,
      body: true,
      createdAt: true,
      customer: { select: { name: true } },
      sender: { select: { name: true } },
    },
  });
  return NextResponse.json({
    viewerId: session.user.id,
    viewerRole: access.viewerRole,
    messages: messages.reverse().map((message) => ({
      id: message.id,
      customerId: message.customerId,
      senderId: message.senderId,
      senderName: message.sender.name,
      customerName: message.customer.name,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "CUSTOMER" && session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "CHAT_ACCESS_DENIED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = messageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_MESSAGE" }, { status: 400 });
  }
  const { id } = await params;
  const access = await authorizeConversation(id, session.user.id, session.user.role);
  if ("error" in access) {
    const status = access.error === "PRODUCT_UNAVAILABLE" ? 404 : 403;
    return NextResponse.json({ errorCode: access.error }, { status });
  }

  let customerId: string;
  if (access.viewerRole === "CUSTOMER") {
    customerId = session.user.id;
  } else {
    customerId = parsed.data.customerId ?? "";
    if (!customerId) {
      return NextResponse.json({ errorCode: "INVALID_CONVERSATION" }, { status: 400 });
    }
    const initiated = await prisma.chatMessage.findFirst({
      where: {
        productId: access.product.id,
        customerId,
        senderId: customerId,
        delivered: true,
      },
      select: { id: true },
    });
    if (!initiated) {
      return NextResponse.json({ errorCode: "CONVERSATION_NOT_FOUND" }, { status: 404 });
    }
  }

  const blockedReason = getChatBlockReason(parsed.data.body);
  const result = await prisma.$transaction(async (tx) => {
    const message = await tx.chatMessage.create({
      data: {
        productId: access.product.id,
        customerId,
        senderId: session.user.id,
        body: parsed.data.body,
        delivered: !blockedReason,
        blockedReason,
      },
      select: { id: true, createdAt: true },
    });
    if (blockedReason) {
      await tx.fraudAlert.create({
        data: {
          chatId: message.id,
          reason: blockedReason,
        },
      });
    }
    return message;
  });

  if (blockedReason) {
    return NextResponse.json({ errorCode: "MESSAGE_BLOCKED" }, { status: 422 });
  }
  return NextResponse.json({
    id: result.id,
    createdAt: result.createdAt.toISOString(),
  });
}
