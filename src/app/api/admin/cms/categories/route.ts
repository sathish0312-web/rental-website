import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const categorySchema = z.object({
  slug: z.string().trim().min(2).max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(80),
  nameTa: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  icon: z.string().trim().min(1).max(16),
  isVisible: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ errorCode: "ADMIN_REQUIRED" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_CATEGORY" }, { status: 400 });
  }

  try {
    const category = await prisma.$transaction(async (tx) => {
      const created = await tx.category.create({ data: parsed.data });
      await tx.auditLog.create({
        data: {
          adminId: session.user.id,
          action: "CATEGORY_CREATED",
          targetType: "Category",
          targetId: created.id,
          metadata: parsed.data,
        },
      });
      return created;
    });
    return NextResponse.json({ id: category.id, slug: category.slug }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ errorCode: "CATEGORY_SLUG_EXISTS" }, { status: 409 });
    }
    throw error;
  }
}
