import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStorageProvider } from "@/lib/storage/local";

const reviewSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; documentId: string }>;
  },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 403 },
    );
  }

  const { id, documentId } = await params;
  const document = await prisma.vendorCertificate.findFirst({
    where: { id: documentId, vendorId: id },
    select: { storageKey: true, mimeType: true, originalName: true },
  });
  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const content = await getStorageProvider().read(document.storageKey);
  if (!content) {
    return NextResponse.json(
      { error: "The stored document is unavailable." },
      { status: 404 },
    );
  }

  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": document.mimeType,
      "Content-Length": String(content.byteLength),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.originalName)}`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; documentId: string }>;
  },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid document review request." },
      { status: 400 },
    );
  }
  if (parsed.data.action === "REJECT" && !parsed.data.reason) {
    return NextResponse.json(
      { error: "A reason is required to reject a document." },
      { status: 400 },
    );
  }

  const { id, documentId } = await params;
  const document = await prisma.vendorCertificate.findFirst({
    where: { id: documentId, vendorId: id },
    select: { id: true, type: true, reviewStatus: true, vendor: { select: { shopName: true } } },
  });
  if (!document) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  const reviewStatus =
    parsed.data.action === "APPROVE" ? "APPROVED" : "REJECTED";
  const updated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.vendorCertificate.updateMany({
      where: { id: document.id, vendorId: id, reviewStatus: "PENDING" },
      data: {
        reviewStatus,
        reviewNote:
          parsed.data.action === "REJECT" ? parsed.data.reason : null,
        reviewedAt: new Date(),
      },
    });
    if (result.count !== 1) return false;

    await transaction.auditLog.create({
      data: {
        adminId: session.user.id,
        action:
          parsed.data.action === "APPROVE"
            ? "VENDOR_DOCUMENT_APPROVED"
            : "VENDOR_DOCUMENT_REJECTED",
        targetType: "VendorCertificate",
        targetId: document.id,
        reason: parsed.data.reason || null,
        metadata: {
          vendorId: id,
          shopName: document.vendor.shopName,
          documentType: document.type,
        },
      },
    });
    return true;
  });
  if (!updated) {
    return NextResponse.json(
      { error: "This document has already been reviewed." },
      { status: 409 },
    );
  }

  return NextResponse.json({ reviewStatus });
}
