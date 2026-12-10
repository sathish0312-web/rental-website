import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomInt,
} from "node:crypto";
import { hash } from "bcryptjs";
import type { Prisma } from "@prisma/client";

export function assertBookingOtpEncryptionConfigured() {
  getBookingOtpEncryptionKey();
}

export async function markBookingPaid(
  tx: Prisma.TransactionClient,
  bookingId: string,
  now = new Date(),
) {
  const pickupOtp = createFourDigitOtp();
  const returnOtp = createFourDigitOtp();
  const changed = await tx.booking.updateMany({
    where: { id: bookingId, status: "PENDING_PAYMENT" },
    data: {
      status: "PAID",
      pickupOtpHash: await hash(pickupOtp, 12),
      pickupOtpCiphertext: encryptBookingOtp(pickupOtp),
      returnOtpHash: await hash(returnOtp, 12),
      returnOtpCiphertext: encryptBookingOtp(returnOtp),
      detailsUnlockedAt: now,
    },
  });
  if (changed.count !== 1) {
    throw new Error("Only a pending booking can be marked as paid.");
  }
}

export function encryptBookingOtp(otp: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getBookingOtpEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(otp, "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptBookingOtp(value: string) {
  const [version, encodedIv, encodedTag, encodedData] = value.split(".");
  if (!version || !encodedIv || !encodedTag || !encodedData || version !== "v1") {
    throw new Error("Encrypted booking OTP data has an invalid format.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getBookingOtpEncryptionKey(),
    Buffer.from(encodedIv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(encodedTag, "base64url"));
  const otp = Buffer.concat([
    decipher.update(Buffer.from(encodedData, "base64url")),
    decipher.final(),
  ]).toString("utf8");
  if (!/^\d{4}$/.test(otp)) {
    throw new Error("Decrypted booking OTP has an invalid format.");
  }
  return otp;
}

function createFourDigitOtp() {
  return randomInt(0, 10_000).toString().padStart(4, "0");
}

function getBookingOtpEncryptionKey() {
  const encoded = process.env.BOOKING_OTP_ENCRYPTION_KEY;
  if (!encoded) {
    throw new Error("BOOKING_OTP_ENCRYPTION_KEY is not configured.");
  }
  const baseKey = Buffer.from(encoded, "base64");
  if (baseKey.length !== 32) {
    throw new Error("BOOKING_OTP_ENCRYPTION_KEY must decode to exactly 32 bytes.");
  }
  return baseKey;
}
