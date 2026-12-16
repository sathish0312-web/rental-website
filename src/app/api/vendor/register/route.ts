import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { encryptPayoutAccount } from "@/lib/payout-encryption";
import { getStorageProvider } from "@/lib/storage/local";
import { readValidatedUpload } from "@/lib/storage/upload";
import { grantVendorLaunchPromoSubscription } from "@/lib/vendor-launch-promo";

export const runtime = "nodejs";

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

const registrationSchema = z
  .object({
    ownerName: z.string().trim().min(2).max(100),
    shopName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    mobile: z.string().trim().regex(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/),
    password: z.string().min(12).max(128),
    district: z.enum(districts),
    area: z.string().trim().min(2).max(100),
    streetAddress: z.string().trim().min(8).max(500),
    certificateType: z.enum(["RENTAL_CERTIFICATE", "TRADE_LICENSE"]),
    identityType: z.enum(["AADHAAR", "PAN"]),
    identityNumber: z
      .string()
      .trim()
      .transform((value) => value.replace(/[\s-]/g, "").toUpperCase())
      .refine(
        (value) => /^\d{12}$/.test(value) || /^[A-Z]{5}\d{4}[A-Z]$/.test(value),
      ),
    payoutMethod: z.enum(["UPI", "BANK"]),
    payoutUpi: z.string().trim().optional(),
    bankName: z.string().trim().optional(),
    bankAccount: z.string().trim().optional(),
    ifsc: z.string().trim().toUpperCase().optional(),
    rightsAgreement: z.literal("true"),
  })
  .superRefine((value, context) => {
    if (value.payoutMethod === "UPI") {
      if (!value.payoutUpi || !/^[\w.-]{2,100}@[A-Za-z][\w.-]{1,60}$/.test(value.payoutUpi)) {
        context.addIssue({
          code: "custom",
          message: "Invalid UPI ID.",
          path: ["payoutUpi"],
        });
      }
    } else {
      if (!value.bankName || value.bankName.length < 2) {
        context.addIssue({
          code: "custom",
          message: "Bank name is required.",
          path: ["bankName"],
        });
      }
      if (!value.bankAccount || !/^\d{9,18}$/.test(value.bankAccount)) {
        context.addIssue({
          code: "custom",
          message: "Bank account number is invalid.",
          path: ["bankAccount"],
        });
      }
      if (!value.ifsc || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(value.ifsc)) {
        context.addIssue({
          code: "custom",
          message: "IFSC code is invalid.",
          path: ["ifsc"],
        });
      }
    }
  });

function formString(data: FormData, key: string) {
  const value = data.get(key);
  return typeof value === "string" ? value : "";
}

function normalizeMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits;
}

function extensionForMime(mimeType: string) {
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType === "image/png") return "png";
  return "jpg";
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function isDatabaseUnavailableError(error: unknown) {
  if (!(error instanceof Error)) return false;
  return /authentication failed against database server|can't reach database server|does not exist in the current database/i.test(
    error.message,
  );
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ errorCode: "INVALID_FORM" }, { status: 400 });
  }

  const parsed = registrationSchema.safeParse({
    ownerName: formString(formData, "ownerName"),
    shopName: formString(formData, "shopName"),
    email: formString(formData, "email"),
    mobile: formString(formData, "mobile"),
    password: formString(formData, "password"),
    district: formString(formData, "district"),
    area: formString(formData, "area"),
    streetAddress: formString(formData, "streetAddress"),
    certificateType: formString(formData, "certificateType"),
    identityType: formString(formData, "identityType"),
    identityNumber: formString(formData, "identityNumber"),
    payoutMethod: formString(formData, "payoutMethod"),
    payoutUpi: formString(formData, "payoutUpi"),
    bankName: formString(formData, "bankName"),
    bankAccount: formString(formData, "bankAccount"),
    ifsc: formString(formData, "ifsc"),
    rightsAgreement: formString(formData, "rightsAgreement"),
  });
  if (!parsed.success) {
    const fields = [
      ...new Set(
        parsed.error.issues
          .map((issue) => issue.path[0])
          .filter((field): field is string => typeof field === "string"),
      ),
    ];
    return NextResponse.json(
      { errorCode: "INVALID_FORM", fields },
      { status: 400 },
    );
  }

  let businessDocument: Awaited<ReturnType<typeof readValidatedUpload>>;
  let identityDocument: Awaited<ReturnType<typeof readValidatedUpload>>;
  try {
    businessDocument = await readValidatedUpload(
      formData.get("businessDocument"),
      ["application/pdf", "image/jpeg", "image/png"],
      5 * 1024 * 1024,
    );
    identityDocument = await readValidatedUpload(
      formData.get("identityDocument"),
      ["application/pdf", "image/jpeg", "image/png"],
      5 * 1024 * 1024,
    );
  } catch {
    return NextResponse.json(
      { errorCode: "INVALID_UPLOAD" },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const mobile = normalizeMobile(input.mobile);
  let payoutAccountEncrypted: string | null = null;
  if (input.payoutMethod === "BANK") {
    try {
      payoutAccountEncrypted = encryptPayoutAccount(input.bankAccount ?? "");
    } catch {
      return NextResponse.json(
        { errorCode: "PAYOUT_ENCRYPTION_NOT_CONFIGURED" },
        { status: 503 },
      );
    }
  }

  const storage = getStorageProvider();
  const certificateKey = `private/vendors/${randomUUID()}.${extensionForMime(businessDocument.mimeType)}`;
  const identityKey = `private/vendors/${randomUUID()}.${extensionForMime(identityDocument.mimeType)}`;
  const savedKeys: string[] = [];

  try {
    await storage.save(certificateKey, businessDocument.content);
    savedKeys.push(certificateKey);
    await storage.save(identityKey, identityDocument.content);
    savedKeys.push(identityKey);

    await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({
        data: {
          name: input.ownerName,
          email: input.email,
          mobile,
          passwordHash: await hash(input.password, 12),
          role: "VENDOR",
        },
      });

      const vendor = await transaction.vendor.create({
        data: {
          userId: user.id,
          shopName: input.shopName,
          ownerName: input.ownerName,
          district: input.district,
          area: input.area,
          streetAddress: input.streetAddress,
          payoutUpi: input.payoutMethod === "UPI" ? input.payoutUpi : null,
          payoutBankName: input.payoutMethod === "BANK" ? input.bankName : null,
          payoutAccountEncrypted,
          payoutAccountLast4:
            input.payoutMethod === "BANK"
              ? input.bankAccount?.slice(-4)
              : null,
          payoutIfsc: input.payoutMethod === "BANK" ? input.ifsc : null,
          aadhaarPanLast4: input.identityNumber.slice(-4),
          rightsAgreementAt: new Date(),
          kycStatus: "PENDING",
          certificates: {
            create: [
              {
                type: input.certificateType,
                storageKey: certificateKey,
                originalName: businessDocument.originalName,
                mimeType: businessDocument.mimeType,
              },
              {
                type: input.identityType,
                storageKey: identityKey,
                originalName: identityDocument.originalName,
                mimeType: identityDocument.mimeType,
              },
            ],
          },
        },
        select: { id: true },
      });
      const settings = await transaction.settings.findUnique({
        where: { id: "platform" },
        select: { vendorLaunchPromoStartsAt: true },
      });
      if (settings?.vendorLaunchPromoStartsAt) {
        await grantVendorLaunchPromoSubscription(
          transaction,
          vendor.id,
          settings.vendorLaunchPromoStartsAt,
        );
      }
    });

    return NextResponse.json({ message: "Application submitted." }, { status: 201 });
  } catch (error) {
    for (const key of savedKeys) {
      await storage.remove(key);
    }
    if (isUniqueConstraintError(error)) {
      return NextResponse.json(
        { errorCode: "ACCOUNT_EXISTS" },
        { status: 409 },
      );
    }
    if (isDatabaseUnavailableError(error)) {
      console.error("Vendor registration could not reach its database.", error);
      return NextResponse.json(
        { errorCode: "DATABASE_UNAVAILABLE" },
        { status: 503 },
      );
    }
    throw error;
  }
}
