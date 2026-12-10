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
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ errorCode: "INVALID_CATEGORY" }, { status: 400 });
  }
  const { id } = await params;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const previous = await tx.category.findUnique({ where: { id } });
      if (!previous) return null;
      const category = await tx.category.update({
        where: { id },
        data: parsed.data,
      });
      await tx.auditLog.create({
        data: {
          adminId: session.user.id,
          action: "CATEGORY_UPDATED",
          targetType: "Category",
          targetId: category.id,
          metadata: {
            before: {
              slug: previous.slug,
              name: previous.name,
              nameTa: previous.nameTa,
              description: previous.description,
              icon: previous.icon,
              isVisible: previous.isVisible,
              sortOrder: previous.sortOrder,
            },
            after: parsed.data,
          },
        },
      });
      return category;
    });
    if (!updated) {
      return NextResponse.json({ errorCode: "CATEGORY_NOT_FOUND" }, { status: 404 });
    }
    return NextResponse.json({ id: updated.id, slug: updated.slug });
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
