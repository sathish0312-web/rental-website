import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { listingDraftRecord, photosFromDraft } from "@/lib/listing-draft";
import { prisma } from "@/lib/prisma";
import {
  getMimeTypeFromStorageKey,
  getStorageProvider,
} from "@/lib/storage/local";

export const runtime = "nodejs";

async function getOwnedDraft(userId: string, draftId: string) {
  const vendor = await prisma.vendor.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!vendor) return null;
  return prisma.listingDraft.findFirst({
    where: { id: draftId, vendorId: vendor.id },
    select: { id: true, data: true },
  });
}

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; index: string }>;
  },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ error: "Vendor access required." }, { status: 403 });
  }

  const { id, index: indexText } = await params;
  const index = Number(indexText);
  if (!Number.isInteger(index) || index < 0 || index > 4) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }
  const draft = await getOwnedDraft(session.user.id, id);
  if (!draft) {
    return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  }
  const key = photosFromDraft(draft.data)[index];
  if (!key) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const content = await getStorageProvider().read(key);
  if (!content) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }
  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": getMimeTypeFromStorageKey(key),
      "Content-Length": String(content.byteLength),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ id: string; index: string }>;
  },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "VENDOR_REQUIRED" }, { status: 403 });
  }
  const { id, index: indexText } = await params;
  const index = Number(indexText);
  if (!Number.isInteger(index) || index < 0 || index > 4) {
    return NextResponse.json({ errorCode: "IMAGE_NOT_FOUND" }, { status: 404 });
  }
  const draft = await getOwnedDraft(session.user.id, id);
  if (!draft) {
    return NextResponse.json({ errorCode: "DRAFT_NOT_FOUND" }, { status: 404 });
  }
  const photos = photosFromDraft(draft.data);
  const [removed] = photos.splice(index, 1);
  if (!removed) {
    return NextResponse.json({ errorCode: "IMAGE_NOT_FOUND" }, { status: 404 });
  }

  await prisma.listingDraft.update({
    where: { id: draft.id },
    data: {
      data: { ...listingDraftRecord(draft.data), photos },
    },
  });
  await getStorageProvider().remove(removed);
  return NextResponse.json({ removed: true });
}
