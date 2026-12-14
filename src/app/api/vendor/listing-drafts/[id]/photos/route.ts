import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { listingDraftRecord, photosFromDraft } from "@/lib/listing-draft";
import { prisma } from "@/lib/prisma";
import { getStorageProvider } from "@/lib/storage/local";
import { readValidatedUpload } from "@/lib/storage/upload";
import { isPrismaSchemaMismatch } from "@/lib/prisma-schema-errors";

export const runtime = "nodejs";

function extensionForMime(mimeType: string) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }
  const { id } = await params;
  const vendor = await prisma.vendor.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!vendor) {
    return NextResponse.json({ errorCode: "VENDOR_NOT_FOUND" }, { status: 404 });
  }
  const draft = await prisma.listingDraft.findFirst({
    where: { id, vendorId: vendor.id },
    select: { id: true },
  });
  if (!draft) {
    return NextResponse.json({ errorCode: "DRAFT_NOT_FOUND" }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ errorCode: "INVALID_UPLOAD" }, { status: 400 });
  }
  const files = formData.getAll("photos");
  if (files.length === 0 || files.length > 5) {
    return NextResponse.json({ errorCode: "INVALID_UPLOAD" }, { status: 400 });
  }

  const uploads = [];
  try {
    for (const file of files) {
      uploads.push(
        await readValidatedUpload(
          file,
          ["image/jpeg", "image/png", "image/webp"],
          5 * 1024 * 1024,
        ),
      );
    }
  } catch {
    return NextResponse.json({ errorCode: "INVALID_UPLOAD" }, { status: 400 });
  }

  const storage = getStorageProvider();
  const savedKeys: string[] = [];
  let photoLimitReached = false;
  try {
    for (const upload of uploads) {
      const key = `private/listings/${vendor.id}/${draft.id}/${randomUUID()}.${extensionForMime(upload.mimeType)}`;
      await storage.save(key, upload.content);
      savedKeys.push(key);
    }

    await prisma.$transaction(
      async (transaction) => {
        const freshDraft = await transaction.listingDraft.findFirst({
          where: { id: draft.id, vendorId: vendor.id },
        });
        if (!freshDraft) throw new Error("Listing draft was removed.");
        const existingPhotos = photosFromDraft(freshDraft.data);
        if (existingPhotos.length + savedKeys.length > 5) {
          photoLimitReached = true;
          throw new Error("A listing can contain no more than five photos.");
        }
        const updatedData = {
          ...listingDraftRecord(freshDraft.data),
          photos: [...existingPhotos, ...savedKeys],
        } as Prisma.InputJsonValue;
        await transaction.listingDraft.update({
          where: { id: freshDraft.id },
          data: { data: updatedData },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return NextResponse.json({ uploaded: savedKeys.length });
  } catch (error) {
    for (const key of savedKeys) {
      await storage.remove(key);
    }
    if (photoLimitReached) {
      return NextResponse.json(
        { errorCode: "PHOTO_LIMIT" },
        { status: 409 },
      );
    }
    if (isPrismaSchemaMismatch(error)) {
      console.error("Listing photo database schema is out of date.", error);
      return NextResponse.json(
        { errorCode: "DATABASE_SCHEMA_OUT_OF_SYNC" },
        { status: 503 },
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json(
        { errorCode: "PHOTO_CONFLICT" },
        { status: 409 },
      );
    }
    throw error;
  }
}
