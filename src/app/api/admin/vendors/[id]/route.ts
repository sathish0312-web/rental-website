import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasApprovedVendorDocuments } from "@/lib/vendor-kyc";

const reviewSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "SUSPEND", "RESTORE"]),
  reason: z.string().trim().max(500).optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review request." }, { status: 400 });
  }
  const { action, reason } = parsed.data;
  if ((action === "REJECT" || action === "SUSPEND") && !reason) {
    return NextResponse.json(
      { error: "A reason is required for this action." },
      { status: 400 },
    );
  }

  const vendor = await prisma.vendor.findUnique({
    where: { id },
    include: { certificates: true },
  });
  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
  }

  if (action === "SUSPEND" && vendor.kycStatus !== "APPROVED") {
    return NextResponse.json(
      { error: "Only an approved vendor can be suspended." },
      { status: 409 },
    );
  }
  if (action === "RESTORE" && vendor.kycStatus !== "SUSPENDED") {
    return NextResponse.json(
      { error: "Only a suspended vendor can be restored." },
      { status: 409 },
    );
  }

  if (action === "APPROVE" || action === "RESTORE") {
    if (
      !hasApprovedVendorDocuments(vendor.certificates) ||
      !vendor.aadhaarPanLast4
    ) {
      return NextResponse.json(
        {
          error:
            "An approved business certificate and approved Aadhaar/PAN document are required.",
        },
        { status: 422 },
      );
    }
  }

  const nextStatus =
    action === "APPROVE" || action === "RESTORE"
      ? "APPROVED"
      : action === "REJECT"
        ? "REJECTED"
        : "SUSPENDED";

  await prisma.$transaction(async (transaction) => {
    await transaction.vendor.update({
      where: { id: vendor.id },
      data: {
        kycStatus: nextStatus,
        kycReviewReason: reason || null,
        kycReviewedAt: new Date(),
      },
    });

    await transaction.auditLog.create({
      data: {
        adminId: session.user.id,
        action: `VENDOR_${action}`,
        targetType: "Vendor",
        targetId: vendor.id,
        reason: reason || null,
        metadata: { shopName: vendor.shopName, previousStatus: vendor.kycStatus },
      },
    });
  });

  return NextResponse.json({ status: nextStatus });
}
