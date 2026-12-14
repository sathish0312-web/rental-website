import { randomUUID } from "node:crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getMimeTypeFromStorageKey,
  getStorageProvider,
} from "@/lib/storage/local";
import { readValidatedUpload } from "@/lib/storage/upload";
import {
  isProfilePhotoSizeValid,
  PROFILE_PHOTO_MAX_BYTES,
} from "@/lib/profile-photo";

export const runtime = "nodejs";

function extensionForMime(mimeType: string) {
  if (mimeType === "image/png") return "png";
  if (mimeType === "image/webp") return "webp";
  return "jpg";
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { profileImageKey: true },
  });
  const key = user?.profileImageKey;
  if (!key || !key.startsWith(`private/profiles/${session.user.id}/`)) {
    return NextResponse.json({ error: "Profile image not found." }, { status: 404 });
  }
  const mimeType = getMimeTypeFromStorageKey(key);
  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    return NextResponse.json({ error: "Profile image not found." }, { status: 404 });
  }
  const content = await getStorageProvider().read(key);
  if (!content) {
    return NextResponse.json({ error: "Profile image not found." }, { status: 404 });
  }
  return new Response(new Uint8Array(content), {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(content.byteLength),
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ errorCode: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (session.user.role !== "CUSTOMER" && session.user.role !== "VENDOR") {
    return NextResponse.json({ errorCode: "PROFILE_EDIT_NOT_ALLOWED" }, { status: 403 });
  }
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ errorCode: "INVALID_UPLOAD" }, { status: 400 });
  }

  const photo = formData.get("photo");
  if (photo instanceof File && !isProfilePhotoSizeValid(photo.size)) {
    return NextResponse.json({ errorCode: "INVALID_UPLOAD" }, { status: 400 });
  }

  let upload: Awaited<ReturnType<typeof readValidatedUpload>>;
  try {
    upload = await readValidatedUpload(
      photo,
      ["image/jpeg", "image/png", "image/webp"],
      PROFILE_PHOTO_MAX_BYTES,
    );
  } catch {
    return NextResponse.json({ errorCode: "INVALID_UPLOAD" }, { status: 400 });
  }

  let storage: ReturnType<typeof getStorageProvider>;
  try {
    storage = getStorageProvider();
  } catch (error) {
    console.error("Profile photo storage is unavailable.", error);
    return NextResponse.json(
      { errorCode: "PROFILE_PHOTO_STORAGE_UNAVAILABLE" },
      { status: 503 },
    );
  }
  const key = `private/profiles/${session.user.id}/${randomUUID()}.${extensionForMime(upload.mimeType)}`;
  try {
    await storage.save(key, upload.content);
  } catch (error) {
    console.error("Profile photo could not be written to storage.", error);
    return NextResponse.json(
      { errorCode: "PROFILE_PHOTO_STORAGE_WRITE_FAILED" },
      { status: 503 },
    );
  }
  let previousKey: string | null = null;
  try {
    const previous = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { profileImageKey: true },
    });
    previousKey = previous?.profileImageKey ?? null;
    await prisma.user.update({
      where: { id: session.user.id },
      data: { profileImageKey: key },
      select: { id: true },
    });
  } catch (error) {
    try {
      await storage.remove(key);
    } catch (cleanupError) {
      console.error("Failed to remove an unclaimed profile photo.", cleanupError);
    }
    console.error("Profile photo key could not be saved to the database.", error);
    return NextResponse.json(
      { errorCode: "PROFILE_PHOTO_DATABASE_SAVE_FAILED" },
      { status: 503 },
    );
  }
  if (previousKey?.startsWith(`private/profiles/${session.user.id}/`)) {
    try {
      await storage.remove(previousKey);
    } catch (error) {
      console.error("The previous profile photo could not be removed.", error);
    }
  }
  return NextResponse.json({ saved: true });
}
