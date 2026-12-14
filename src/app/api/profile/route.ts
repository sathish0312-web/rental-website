import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const districts = [
  "CHENNAI",
  "MADURAI",
  "COIMBATORE",
  "TIRUCHIRAPPALLI",
  "SALEM",
  "TIRUNELVELI",
  "ERODE",
  "VELLORE",
] as const;

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  mobile: z.string().trim().regex(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/),
  district: z.enum(districts),
  shopName: z.string().trim().min(2).max(120).optional(),
  area: z.string().trim().min(2).max(100).optional(),
  streetAddress: z.string().trim().min(8).max(500).optional(),
});

function normalizeMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits;
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "CUSTOMER" && session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "PROFILE_EDIT_NOT_ALLOWED" }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_PROFILE" }, { status: 400 });
  }
  if (
    session.user.role === "VENDOR" &&
    (!parsed.data.shopName || !parsed.data.area || !parsed.data.streetAddress)
  ) {
    return NextResponse.json({ errorCode: "INVALID_VENDOR_PROFILE" }, { status: 400 });
  }

  try {
    const updatedUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: session.user.id },
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          mobile: normalizeMobile(parsed.data.mobile),
          district: parsed.data.district,
        },
        select: { id: true },
      });
      if (session.user.role === "VENDOR") {
        const vendor = await tx.vendor.update({
          where: { userId: user.id },
          data: {
            ownerName: parsed.data.name,
            shopName: parsed.data.shopName!,
            district: parsed.data.district,
            area: parsed.data.area!,
            streetAddress: parsed.data.streetAddress!,
          },
          select: { id: true },
        });
        await tx.product.updateMany({
          where: { vendorId: vendor.id },
          data: { district: parsed.data.district },
        });
        await tx.listingBoost.updateMany({
          where: { vendorId: vendor.id },
          data: { district: parsed.data.district },
        });
      }
      return user;
    });
    return NextResponse.json({ saved: true, userId: updatedUser.id });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ errorCode: "ACCOUNT_EXISTS" }, { status: 409 });
    }
    throw error;
  }
}
