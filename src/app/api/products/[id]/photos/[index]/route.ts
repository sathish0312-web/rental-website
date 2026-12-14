import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getMimeTypeFromStorageKey,
  getStorageProvider,
} from "@/lib/storage/local";
import { getVendorKycListingFilter } from "@/lib/vendor-kyc";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; index: string }> },
) {
  const { id, index: indexText } = await params;
  const index = Number(indexText);
  if (!Number.isInteger(index) || index < 0 || index > 4) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const product = await prisma.product.findFirst({
    where: {
      id,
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
    select: { vendorId: true, imageUrls: true },
  });
  const storageKey = product?.imageUrls[index];
  if (
    !product ||
    !storageKey ||
    !storageKey.startsWith(`private/listings/${product.vendorId}/`)
  ) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const mimeType = getMimeTypeFromStorageKey(storageKey);
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }
  const content = await getStorageProvider().read(storageKey);
  if (!content) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(content.byteLength),
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
