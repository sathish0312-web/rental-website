import { Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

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
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
    mobile: z.string().trim().regex(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/),
    password: z.string().min(12).max(128),
    district: z.enum(districts),
    identityType: z.enum(["AADHAAR", "DRIVING_LICENSE"]),
    identityNumber: z
      .string()
      .trim()
      .transform((value) => value.replace(/[\s-]/g, "").toUpperCase()),
  })
  .superRefine((value, context) => {
    const valid =
      value.identityType === "AADHAAR"
        ? /^[2-9]\d{11}$/.test(value.identityNumber)
        : /^(?=.*[A-Z])(?=.*\d)[A-Z0-9]{6,20}$/.test(value.identityNumber);
    if (!valid) {
      context.addIssue({
        code: "custom",
        message: "Invalid identity number.",
        path: ["identityNumber"],
      });
    }
  });

function normalizeMobile(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits;
}

function isDatabaseUnavailableError(error: unknown) {
  return (
    error instanceof Error &&
    /authentication failed against database server|can't reach database server|does not exist in the current database/i.test(
      error.message,
    )
  );
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        errorCode: "INVALID_REGISTRATION",
        fields: [
          ...new Set(
            parsed.error.issues
              .map((issue) => issue.path[0])
              .filter((field): field is string => typeof field === "string"),
          ),
        ],
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  try {
    await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        mobile: normalizeMobile(input.mobile),
        passwordHash: await hash(input.password, 12),
        role: "CUSTOMER",
        district: input.district,
        identityType: input.identityType,
        identityLast4: input.identityNumber.slice(-4),
      },
      select: { id: true },
    });
    return NextResponse.json({ created: true }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json({ errorCode: "ACCOUNT_EXISTS" }, { status: 409 });
    }
    if (isDatabaseUnavailableError(error)) {
      console.error("Customer registration could not reach its database.", error);
      return NextResponse.json(
        { errorCode: "DATABASE_UNAVAILABLE" },
        { status: 503 },
      );
    }
    throw error;
  }
}
