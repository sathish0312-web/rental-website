import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStorageProvider } from "@/lib/storage/local";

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
